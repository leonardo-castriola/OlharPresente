using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using OlharPresente.Application.DTOs;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Infrastructure.Persistence.Context;
using OlharPresente.TestesIntegracao.Infraestrutura;

namespace OlharPresente.TestesIntegracao;

public class FluxosSegurancaEConcorrenciaTests(OlharPresenteWebAppFactory factory)
    : IClassFixture<OlharPresenteWebAppFactory>
{
    private static readonly byte[] CabecalhoPngValido =
    [
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x01, 0x40, 0x00, 0x00, 0x00, 0xF0
    ];

    [Fact]
    public async Task CadastroPublico_ComPerfilAdminNoPayload_DeveCriarParticipanteEImpedirAcessoAdmin()
    {
        using var client = factory.CreateClient();
        var sufixo = Guid.NewGuid().ToString("N")[..10];
        var email = $"it_pub_{sufixo}@teste.com";
        var doc = $"ITPUB{sufixo}";

        Guid? usuarioCriadoId = null;
        try
        {
            var jsonMalicioso = $$"""
                {
                  "nomeCompleto": "Visitante Integracao",
                  "email": "{{email}}",
                  "documento": "{{doc}}",
                  "senha": "SenhaSegura123!",
                  "perfil": 1
                }
                """;

            using var content = new StringContent(jsonMalicioso, Encoding.UTF8, "application/json");
            var respRegistro = await client.PostAsync("/api/autenticacao/registrar", content);
            Assert.Equal(HttpStatusCode.Created, respRegistro.StatusCode);

            var auth = await respRegistro.Content.ReadFromJsonAsync<AuthResponse>();
            Assert.NotNull(auth);
            usuarioCriadoId = auth!.UsuarioId;
            Assert.Equal(EnumPerfilUsuario.Participante, auth.Perfil);

            // Confirma no pipeline real de autorização que o token recebido recebe 403 em rotas administrativas
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);

            var respEventosAdmin = await client.GetAsync("/api/eventos/gerenciar");
            Assert.Equal(HttpStatusCode.Forbidden, respEventosAdmin.StatusCode);

            var respPromover = await client.PatchAsJsonAsync(
                $"/api/usuarios/{auth.UsuarioId}/perfil",
                new AlterarPerfilUsuarioRequest(EnumPerfilUsuario.Administrador));
            Assert.Equal(HttpStatusCode.Forbidden, respPromover.StatusCode);
        }
        finally
        {
            await LimparDadosTesteAsync(usuarioIds: usuarioCriadoId.HasValue ? [usuarioCriadoId.Value] : []);
        }
    }

    [Fact]
    public async Task PromocaoPorAdministrador_DeveAtualizarPerfilEPersistirAuditoriaNoPostgreSql()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var (participante, _) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);

        try
        {
            using var client = factory.CreateClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);

            var resp = await client.PatchAsJsonAsync(
                $"/api/usuarios/{participante.Id}/perfil",
                new AlterarPerfilUsuarioRequest(EnumPerfilUsuario.Administrador));

            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
            var body = await resp.Content.ReadFromJsonAsync<UsuarioPerfilResponse>();
            Assert.NotNull(body);
            Assert.Equal(EnumPerfilUsuario.Administrador, body!.Perfil);

            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
            var auditoria = await db.AuditoriasAlteracaoPerfil
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.UsuarioAlvoId == participante.Id && a.OperadorId == admin.Id);

            Assert.NotNull(auditoria);
            Assert.Equal(EnumPerfilUsuario.Participante, auditoria!.PerfilAnterior);
            Assert.Equal(EnumPerfilUsuario.Administrador, auditoria.NovoPerfil);
        }
        finally
        {
            await LimparDadosTesteAsync(usuarioIds: [admin.Id, participante.Id]);
        }
    }

    [Fact]
    public async Task Biometria_FluxoCompletoComValidacaoUploadRevogacaoEMinhaAuditoria_DevePreservarTrilhaLgpd()
    {
        var (participante, token) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);

        try
        {
            using var client = factory.CreateClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

            // 1. Consulta termo vigente
            var respTermo = await client.GetAsync("/api/biometria/termo-atual");
            Assert.Equal(HttpStatusCode.OK, respTermo.StatusCode);
            var termo = await respTermo.Content.ReadFromJsonAsync<TermoConsentimentoBiometriaResponse>();
            Assert.NotNull(termo);
            Assert.False(string.IsNullOrWhiteSpace(termo!.VersaoTermo));
            Assert.True(termo.DiasRetencao > 0);

            // 2. Arquivo texto disfarçado de JPEG deve ser rejeitado (magic bytes -> 422)
            using (var formFalso = CriarFormUploadBiometria("texto falso"u8.ToArray(), "falso.jpg", "image/jpeg"))
            {
                var respFalso = await client.PostAsync("/api/biometria", formFalso);
                Assert.Equal(HttpStatusCode.UnprocessableEntity, respFalso.StatusCode);
            }

            // 3. Cadastro biométrico válido (PNG)
            factory.ServicoVisao.VetorAtual = ServicoVisaoStub.CriarVetorUnitario(indicePrincipal: 17);
            using (var formValido = CriarFormUploadBiometria(CabecalhoPngValido, "rosto.png", "image/png"))
            {
                var respCadastro = await client.PostAsync("/api/biometria", formValido);
                Assert.Equal(HttpStatusCode.OK, respCadastro.StatusCode);
            }

            // 4. Revogação física do vetor
            var respRevogar = await client.DeleteAsync("/api/biometria");
            Assert.Equal(HttpStatusCode.NoContent, respRevogar.StatusCode);

            // 5. Confirma que o vetor foi fisicamente removido, mas a trilha LGPD permanece acessível ao titular
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
                var biometriaRestante = await db.BiometriasFaciais
                    .AsNoTracking()
                    .FirstOrDefaultAsync(b => b.UsuarioId == participante.Id);
                Assert.Null(biometriaRestante);
            }

            var respAuditoria = await client.GetAsync("/api/biometria/minha-auditoria");
            Assert.Equal(HttpStatusCode.OK, respAuditoria.StatusCode);
            var historico = await respAuditoria.Content.ReadFromJsonAsync<List<AuditoriaConsentimentoResponse>>();
            Assert.NotNull(historico);
            Assert.Contains(historico!, h => h.Acao == EnumAcaoConsentimento.Concedido.ToString());
            Assert.Contains(historico!, h => h.Acao == EnumAcaoConsentimento.Revogado.ToString());
        }
        finally
        {
            await LimparDadosTesteAsync(usuarioIds: [participante.Id]);
        }
    }

    [Fact]
    public async Task CheckInManual_OitoRequisicoesSimultaneas_DevePersistirUmaLinhaRetornar200IdempotenteENotificarUmaVez()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var (participante, _) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        var (evento, inscricao) = await CriarEventoComInscricaoAsync(admin.Id, participante.Id);

        try
        {
            const int totalRequisicoes = 8;
            var tarefas = Enumerable.Range(0, totalRequisicoes).Select(async _ =>
            {
                using var client = factory.CreateClient();
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);
                var resp = await client.PostAsJsonAsync(
                    $"/api/eventos/{evento.Id}/check-in/manual",
                    new CheckInFallbackManualRequest(participante.Documento));
                var corpo = await resp.Content.ReadFromJsonAsync<CheckInResponse>();
                return (resp.StatusCode, corpo);
            });

            var resultados = await Task.WhenAll(tarefas);

            Assert.All(resultados, r =>
            {
                Assert.Equal(HttpStatusCode.OK, r.StatusCode);
                Assert.NotNull(r.corpo);
                Assert.True(r.corpo!.PresencaConfirmada);
            });

            Assert.Equal(1, resultados.Count(r => !r.corpo!.JaEstavaRegistrado));
            Assert.Equal(totalRequisicoes - 1, resultados.Count(r => r.corpo!.JaEstavaRegistrado));
            Assert.Equal(1, factory.Notificador.ContarPorEventoEUsuario(evento.Id, participante.Id));

            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
            var linhasNoBanco = await db.RegistrosPresenca.CountAsync(r => r.InscricaoId == inscricao.Id);
            Assert.Equal(1, linhasNoBanco);
        }
        finally
        {
            await LimparDadosTesteAsync(usuarioIds: [admin.Id, participante.Id], eventoIds: [evento.Id]);
        }
    }

    [Fact]
    public async Task CheckInFacial_SeisRequisicoesSimultaneas_DevePersistirUmaLinhaRetornar200IdempotenteENotificarUmaVez()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var (participante, _) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        var (evento, inscricao) = await CriarEventoComInscricaoAsync(admin.Id, participante.Id);

        // Cadastra vetor exclusivo para este teste no PostgreSQL/pgvector
        var vetorUnico = ServicoVisaoStub.CriarVetorUnitario(indicePrincipal: 42);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
            await db.BiometriasFaciais.AddAsync(new BiometriaFacial(participante.Id, vetorUnico, consentimentoLgpdAceito: true));
            await db.SaveChangesAsync();
        }

        factory.ServicoVisao.VetorAtual = vetorUnico;

        try
        {
            const int totalRequisicoes = 6;
            var tarefas = Enumerable.Range(0, totalRequisicoes).Select(async _ =>
            {
                using var client = factory.CreateClient();
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);
                using var form = CriarFormUploadCheckInFacial(CabecalhoPngValido, "frame.png", "image/png");
                var resp = await client.PostAsync($"/api/eventos/{evento.Id}/check-in/facial", form);
                var corpo = await resp.Content.ReadFromJsonAsync<CheckInResponse>();
                return (resp.StatusCode, corpo);
            });

            var resultados = await Task.WhenAll(tarefas);

            Assert.All(resultados, r =>
            {
                Assert.Equal(HttpStatusCode.OK, r.StatusCode);
                Assert.NotNull(r.corpo);
                Assert.True(r.corpo!.PresencaConfirmada);
            });

            Assert.Equal(1, resultados.Count(r => !r.corpo!.JaEstavaRegistrado));
            Assert.Equal(totalRequisicoes - 1, resultados.Count(r => r.corpo!.JaEstavaRegistrado));
            Assert.Equal(1, factory.Notificador.ContarPorEventoEUsuario(evento.Id, participante.Id));

            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
            var linhasNoBanco = await db.RegistrosPresenca.CountAsync(r => r.InscricaoId == inscricao.Id);
            Assert.Equal(1, linhasNoBanco);
        }
        finally
        {
            await LimparDadosTesteAsync(usuarioIds: [admin.Id, participante.Id], eventoIds: [evento.Id]);
        }
    }

    private async Task<(Usuario Usuario, string Token)> CriarUsuarioNoBancoAsync(EnumPerfilUsuario perfil)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
        var criptografia = scope.ServiceProvider.GetRequiredService<IServicoCriptografiaSenha>();
        var jwt = scope.ServiceProvider.GetRequiredService<IServicoTokenJwt>();

        var sufixo = Guid.NewGuid().ToString("N")[..10];
        var usuario = new Usuario(
            $"Usuario IT {sufixo}",
            $"it_{sufixo}@teste.com",
            $"DOC{sufixo}",
            criptografia.GerarHash("SenhaSegura123!"),
            perfil);

        await db.Usuarios.AddAsync(usuario);
        await db.SaveChangesAsync();

        return (usuario, jwt.GerarToken(usuario));
    }

    private async Task<(EventoAula Evento, Inscricao Inscricao)> CriarEventoComInscricaoAsync(Guid organizadorId, Guid participanteId)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();

        var agora = DateTime.UtcNow;
        var evento = new EventoAula(
            organizadorId,
            $"Evento Concorrencia IT {Guid.NewGuid():N}"[..40],
            "Teste de integracao concorrente",
            "Sala Integracao",
            agora.AddMinutes(-10),
            agora.AddHours(2),
            15,
            30,
            50,
            "Apresentador IT");
        evento.IniciarEvento();

        var inscricao = new Inscricao(evento.Id, participanteId);
        await db.EventosAulas.AddAsync(evento);
        await db.Inscricoes.AddAsync(inscricao);
        await db.SaveChangesAsync();

        return (evento, inscricao);
    }

    private async Task LimparDadosTesteAsync(Guid[]? usuarioIds = null, Guid[]? eventoIds = null)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();

        if (eventoIds is { Length: > 0 })
        {
            await db.EventosAulas.Where(e => eventoIds.Contains(e.Id)).ExecuteDeleteAsync();
        }

        if (usuarioIds is { Length: > 0 })
        {
            await db.AuditoriasConsentimentoBiometrico
                .Where(a => usuarioIds.Contains(a.UsuarioId))
                .ExecuteDeleteAsync();

            await db.AuditoriasAlteracaoPerfil
                .Where(a => usuarioIds.Contains(a.UsuarioAlvoId) || usuarioIds.Contains(a.OperadorId))
                .ExecuteDeleteAsync();

            await db.Usuarios.Where(u => usuarioIds.Contains(u.Id)).ExecuteDeleteAsync();
        }
    }

    private static MultipartFormDataContent CriarFormUploadBiometria(byte[] conteudo, string nomeArquivo, string contentType)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent("true"), "consentimentoLgpdAceito" }
        };
        var fileContent = new ByteArrayContent(conteudo);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(fileContent, "imagem", nomeArquivo);
        return form;
    }

    private static MultipartFormDataContent CriarFormUploadCheckInFacial(byte[] conteudo, string nomeArquivo, string contentType)
    {
        var form = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent(conteudo);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(fileContent, "imagem", nomeArquivo);
        return form;
    }
}
