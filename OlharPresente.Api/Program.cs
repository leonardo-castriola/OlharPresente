using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using OlharPresente.Api.Extensions;
using OlharPresente.Api.Hubs;
using OlharPresente.Api.Middlewares;
using OlharPresente.Application.Interfaces;
using OlharPresente.Application.UseCases.Autenticacao;
using OlharPresente.Application.UseCases.Biometria;
using OlharPresente.Application.UseCases.CheckIn;
using OlharPresente.Application.UseCases.Eventos;
using OlharPresente.Infrastructure;
using OlharPresente.Infrastructure.Persistence.Context;
using System.Text;

var builder = WebApplication.CreateBuilder(args);

// Camada de Infraestrutura
builder.Services.AdicionarInfraestrutura(builder.Configuration);

// Casos de Uso (Application)
builder.Services.AddScoped<RegistrarUsuarioUseCase>();
builder.Services.AddScoped<AlterarPerfilUsuarioUseCase>();
builder.Services.AddScoped<LoginUseCase>();
builder.Services.AddScoped<CadastrarBiometriaUseCase>();
builder.Services.AddScoped<RevogarBiometriaUseCase>();
builder.Services.AddScoped<CriarEventoAulaUseCase>();
builder.Services.AddScoped<InscreverParticipanteUseCase>();
builder.Services.AddScoped<RealizarCheckInFacialUseCase>();
builder.Services.AddScoped<RealizarCheckInManualUseCase>();

// SignalR e Notificador
builder.Services.AddSignalR();
builder.Services.AddScoped<INotificadorPresencaTempoReal, NotificadorPresencaSignalR>();

// Autenticação JWT (incluindo suporte via QueryString para o SignalR)
var chaveJwt = builder.Configuration["Jwt:ChaveSecreta"]!;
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
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(chaveJwt))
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

// CORS para o Frontend Angular
builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsAngular", policy =>
    {
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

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

// Aplica migrations automaticamente ao subir o container
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
    await db.Database.MigrateAsync();
}

await app.InicializarAdministradorInicialAsync();

app.UseMiddleware<TratamentoExcecoesMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
    app.MapGet("/", () => Results.Redirect("/swagger")).ExcludeFromDescription();
}

app.UseCors("CorsAngular");
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<PresencaHub>("/hubs/presenca");

app.Run();