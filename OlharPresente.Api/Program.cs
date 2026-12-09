using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using OlharPresente.Api.BackgroundServices;
using OlharPresente.Api.Extensions;
using OlharPresente.Api.Hubs;
using OlharPresente.Api.Middlewares;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.Security;
using OlharPresente.Application.UseCases.Autenticacao;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Application.UseCases.CheckIn;
using OlharPresente.Application.UseCases.Eventos;
using OlharPresente.Infrastructure;
using OlharPresente.Infrastructure.Persistence.Context;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
var chaveJwt = builder.Configuration["Jwt:ChaveSecreta"];
var origensCors = ValidadorConfiguracaoSeguranca.ResolverOrigensCors(
    builder.Configuration.GetSection("Cors:OrigensPermitidas").Get<string[]>(),
    builder.Configuration["Cors:OrigensPermitidasCsv"] ?? builder.Configuration["CORS_ORIGENS_PERMITIDAS"]);

// Fail-fast: impede inicialização sem segredos válidos ou com valores padrão fora de Development
ValidadorConfiguracaoSeguranca.Validar(
    builder.Environment.IsDevelopment(),
    connectionString,
    chaveJwt,
    origensCors);

// Camada de Infraestrutura
builder.Services.AdicionarInfraestrutura(builder.Configuration);

// Validação de upload de imagens biométricas
var limitesUploadImagem = builder.Configuration
    .GetSection(LimitesUploadImagemOptions.Secao)
    .Get<LimitesUploadImagemOptions>() ?? new LimitesUploadImagemOptions();
builder.Services.AddSingleton(limitesUploadImagem);
builder.Services.AddSingleton<ValidadorImagemUpload>();

// Rate limiting por usuário autenticado (ou IP) nos endpoints biométricos
var biometriaPermitLimit = builder.Configuration.GetValue("RateLimiting:BiometriaUpload:PermitLimit", 15);
var biometriaWindowSeconds = builder.Configuration.GetValue("RateLimiting:BiometriaUpload:WindowSeconds", 60);
var checkInPermitLimit = builder.Configuration.GetValue("RateLimiting:CheckInFacial:PermitLimit", 60);
var checkInWindowSeconds = builder.Configuration.GetValue("RateLimiting:CheckInFacial:WindowSeconds", 60);

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        var payload = JsonSerializer.Serialize(new
        {
            sucesso = false,
            erro = "Muitas requisições em pouco tempo. Aguarde alguns instantes e tente novamente.",
            timestamp = DateTime.UtcNow
        });
        await context.HttpContext.Response.WriteAsync(payload, cancellationToken);
    };

    static string ObterChaveParticao(HttpContext httpContext) =>
        httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
        ?? httpContext.User.FindFirstValue("sub")
        ?? httpContext.Connection.RemoteIpAddress?.ToString()
        ?? "anonimo";

    options.AddPolicy("BiometriaUpload", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"biometria:{ObterChaveParticao(httpContext)}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = Math.Max(1, biometriaPermitLimit),
                Window = TimeSpan.FromSeconds(Math.Max(1, biometriaWindowSeconds)),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            }));

    options.AddPolicy("CheckInFacial", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: $"checkin:{ObterChaveParticao(httpContext)}",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = Math.Max(1, checkInPermitLimit),
                Window = TimeSpan.FromSeconds(Math.Max(1, checkInWindowSeconds)),
                QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                QueueLimit = 0
            }));
});

// Política de retenção e governança biométrica (LGPD)
var politicaBiometria = builder.Configuration
    .GetSection(PoliticaRetencaoBiometriaOptions.Secao)
    .Get<PoliticaRetencaoBiometriaOptions>() ?? new PoliticaRetencaoBiometriaOptions();
builder.Services.AddSingleton(politicaBiometria);

var cadastroAdministradorOptions = builder.Configuration
    .GetSection(CadastroAdministradorOptions.Secao)
    .Get<CadastroAdministradorOptions>() ?? new CadastroAdministradorOptions();
builder.Services.AddSingleton(cadastroAdministradorOptions);

// Casos de Uso (Application)
builder.Services.AddScoped<RegistrarUsuarioUseCase>();
builder.Services.AddScoped<RegistrarAdministradorUseCase>();
builder.Services.AddScoped<AlterarPerfilUsuarioUseCase>();
builder.Services.AddScoped<LoginUseCase>();
builder.Services.AddScoped<CadastrarBiometriaUseCase>();
builder.Services.AddScoped<RevogarBiometriaUseCase>();
builder.Services.AddScoped<DescartarBiometriasExpiradasUseCase>();
builder.Services.AddScoped<CriarEventoAulaUseCase>();
builder.Services.AddScoped<InscreverParticipanteUseCase>();
builder.Services.AddScoped<CancelarInscricaoUseCase>();
builder.Services.AddScoped<RealizarCheckInFacialUseCase>();
builder.Services.AddScoped<RealizarCheckInManualUseCase>();

builder.Services.AddHostedService<LimpezaBiometriaExpiradaWorker>();
builder.Services.AddHostedService<EncerramentoEventosExpiradosWorker>();

// SignalR e Notificador
builder.Services.AddSignalR();
builder.Services.AddScoped<INotificadorPresencaTempoReal, NotificadorPresencaSignalR>();

// Autenticação JWT (incluindo suporte via QueryString para o SignalR)
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Emissor"],
            ValidAudience = builder.Configuration["Jwt:Audiencia"],
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(chaveJwt!))
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs/presenca"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();

// CORS parametrizado por ambiente (origens explícitas com credenciais)
builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsAngular", policy =>
    {
        if (origensCors.Length > 0)
        {
            policy.WithOrigins(origensCors)
                  .AllowAnyHeader()
                  .AllowAnyMethod()
                  .AllowCredentials();
        }
    });
});

builder.Services.AdicionarConfiguracaoProxyReverso(builder.Configuration);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo { Title = "OlharPresente API", Version = "v1" });
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Insira o token JWT no formato: Bearer {seu_token}",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });
    c.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document, null)] = []
    });
});

var app = builder.Build();

var aplicarMigrations = builder.Configuration.GetValue<bool>("Database:AplicarMigrationsNoStartup");
if (aplicarMigrations)
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
    await db.Database.MigrateAsync();
}

await app.InicializarAdministradorInicialAsync();
await app.InicializarDadosDemoAsync();

app.UseForwardedHeaders();
app.UseMiddleware<TratamentoExcecoesMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
}
else
{
    app.UseHsts();
    if (builder.Configuration.GetValue<bool>("Https:HabilitarRedirecionamento"))
    {
        app.UseHttpsRedirection();
    }
}

app.UseCors("CorsAngular");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/health/live", () => Results.Ok(new
{
    status = "ativo",
    servico = "olhar-presente-api"
})).ExcludeFromDescription();

app.MapGet("/health", async (OlharPresenteDbContext db, CancellationToken cancellationToken) =>
{
    var bancoDisponivel = await db.Database.CanConnectAsync(cancellationToken);
    if (!bancoDisponivel)
    {
        return Results.Json(new
        {
            status = "indisponivel",
            servico = "olhar-presente-api",
            banco = "indisponivel"
        }, statusCode: StatusCodes.Status503ServiceUnavailable);
    }

    return Results.Ok(new
    {
        status = "saudavel",
        servico = "olhar-presente-api",
        banco = "conectado"
    });
}).ExcludeFromDescription();

app.MapControllers();
app.MapHub<PresencaHub>("/hubs/presenca");

app.Run();

public partial class Program;