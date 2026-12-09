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
using OlharPresente.Infrastructure.Persistence.Seed;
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

    [Fact]
    public async Task ToleranciasAntesEDepois_DevemControlarCheckInReaberturaEEncerramentoAutomaticoNoPostgreSql()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var (participante, tokenParticipante) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        Guid? eventoId = null;

        try
        {
            using var clientAdmin = factory.CreateClient();
            clientAdmin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);

            using var clientParticipante = factory.CreateClient();
            clientParticipante.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenParticipante);

            var agora = DateTime.UtcNow;

            // 1. Cria evento começando daqui a 30 min com Tol. Antes = 10 min (janela ainda NÃO abriu)
            var respCriar = await clientAdmin.PostAsJsonAsync("/api/eventos", new CriarEventoAulaRequest(
                "Evento Tolerancias IT",
                "Teste E2E de Tol. Antes e Tol. Depois",
                "Auditório IT",
                agora.AddMinutes(30),
                agora.AddMinutes(90),
                ToleranciaMinutosAntes: 10,
                ToleranciaMinutosDepois: 5,
                CapacidadeMaxima: 10,
                Apresentador: "Prof. IT"));
            Assert.Equal(HttpStatusCode.Created, respCriar.StatusCode);
            var evento = await respCriar.Content.ReadFromJsonAsync<EventoAulaResponse>();
            Assert.NotNull(evento);
            eventoId = evento!.Id;
            Assert.Equal(10, evento.ToleranciaMinutosAntes);
            Assert.Equal(5, evento.ToleranciaMinutosDepois);

            // Inscreve participante e abre portaria
            var respInscrever = await clientParticipante.PostAsync($"/api/eventos/{eventoId}/inscrever", null);
            Assert.Equal(HttpStatusCode.OK, respInscrever.StatusCode);

            var respIniciar = await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/iniciar", null);
            Assert.Equal(HttpStatusCode.NoContent, respIniciar.StatusCode);

            // 2. Check-in antes da Tol. Antes deve ser bloqueado (422)
            var respCheckInCedo = await clientAdmin.PostAsJsonAsync(
                $"/api/eventos/{eventoId}/check-in/manual",
                new CheckInFallbackManualRequest(participante.Documento));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, respCheckInCedo.StatusCode);
            using (var docErroCedo = await System.Text.Json.JsonDocument.ParseAsync(await respCheckInCedo.Content.ReadAsStreamAsync()))
            {
                var erroCedo = docErroCedo.RootElement.GetProperty("erro").GetString() ?? string.Empty;
                Assert.Contains("ainda não foi liberado", erroCedo, StringComparison.OrdinalIgnoreCase);
            }

            // 3. Amplia Tol. Antes para 40 min -> agora está dentro da janela -> check-in deve funcionar!
            var respAtualizarAntes = await clientAdmin.PutAsJsonAsync($"/api/eventos/{eventoId}", new AtualizarEventoAulaRequest(
                "Evento Tolerancias IT",
                "Teste E2E de Tol. Antes e Tol. Depois",
                "Auditório IT",
                agora.AddMinutes(30),
                agora.AddMinutes(90),
                ToleranciaMinutosAntes: 40,
                ToleranciaMinutosDepois: 10,
                CapacidadeMaxima: 10,
                Apresentador: "Prof. IT"));
            Assert.Equal(HttpStatusCode.OK, respAtualizarAntes.StatusCode);

            var respCheckInOk = await clientAdmin.PostAsJsonAsync(
                $"/api/eventos/{eventoId}/check-in/manual",
                new CheckInFallbackManualRequest(participante.Documento));
            Assert.Equal(HttpStatusCode.OK, respCheckInOk.StatusCode);

            // 4. Ajusta término para 2 min atrás com Tol. Depois = 10 min -> encerrar e reabrir dentro do prazo deve funcionar
            var respAtualizarDepois = await clientAdmin.PutAsJsonAsync($"/api/eventos/{eventoId}", new AtualizarEventoAulaRequest(
                "Evento Tolerancias IT",
                "Teste E2E de Tol. Antes e Tol. Depois",
                "Auditório IT",
                agora.AddMinutes(-60),
                agora.AddMinutes(-2),
                ToleranciaMinutosAntes: 15,
                ToleranciaMinutosDepois: 10,
                CapacidadeMaxima: 10,
                Apresentador: "Prof. IT"));
            Assert.Equal(HttpStatusCode.OK, respAtualizarDepois.StatusCode);

            Assert.Equal(HttpStatusCode.NoContent, (await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/encerrar", null)).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/reabrir", null)).StatusCode);

            // 5. Reduz Tol. Depois para 0 min (já expirou há 2 min) -> listagem deve encerrar automaticamente no banco
            var respExpirar = await clientAdmin.PutAsJsonAsync($"/api/eventos/{eventoId}", new AtualizarEventoAulaRequest(
                "Evento Tolerancias IT",
                "Teste E2E de Tol. Antes e Tol. Depois",
                "Auditório IT",
                agora.AddMinutes(-60),
                agora.AddMinutes(-2),
                ToleranciaMinutosAntes: 15,
                ToleranciaMinutosDepois: 0,
                CapacidadeMaxima: 10,
                Apresentador: "Prof. IT"));
            Assert.Equal(HttpStatusCode.OK, respExpirar.StatusCode);

            var respListaAdmin = await clientAdmin.GetAsync("/api/eventos/gerenciar");
            Assert.Equal(HttpStatusCode.OK, respListaAdmin.StatusCode);
            var listaAdmin = await respListaAdmin.Content.ReadFromJsonAsync<List<EventoAulaResponse>>();
            var eventoListado = listaAdmin!.First(e => e.Id == eventoId);
            Assert.Equal(EnumStatusEvento.Encerrado, eventoListado.Status);

            var respListaAbertos = await clientParticipante.GetAsync("/api/eventos");
            var listaAbertos = await respListaAbertos.Content.ReadFromJsonAsync<List<EventoAulaResponse>>();
            Assert.DoesNotContain(listaAbertos!, e => e.Id == eventoId);

            var respReabrirExpirado = await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/reabrir", null);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, respReabrirExpirado.StatusCode);
        }
        finally
        {
            await LimparDadosTesteAsync(
                usuarioIds: [admin.Id, participante.Id],
                eventoIds: eventoId.HasValue ? [eventoId.Value] : []);
        }
    }

    [Fact]
    public async Task Vagas_SeisInscricoesSimultaneasParaDuasVagas_DeveBloquearExcessoEValidarReducaoNaEdicao()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var participantes = new List<(Usuario Usuario, string Token)>();
        for (var i = 0; i < 6; i++)
        {
            participantes.Add(await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante));
        }

        Guid? eventoId = null;
        try
        {
            using var clientAdmin = factory.CreateClient();
            clientAdmin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);

            var agora = DateTime.UtcNow;
            var respCriar = await clientAdmin.PostAsJsonAsync("/api/eventos", new CriarEventoAulaRequest(
                "Evento Vagas IT",
                "Teste E2E de capacidade máxima",
                "Sala Vagas",
                agora.AddHours(1),
                agora.AddHours(3),
                ToleranciaMinutosAntes: 15,
                ToleranciaMinutosDepois: 30,
                CapacidadeMaxima: 2,
                Apresentador: "Prof. Vagas"));
            Assert.Equal(HttpStatusCode.Created, respCriar.StatusCode);
            var evento = await respCriar.Content.ReadFromJsonAsync<EventoAulaResponse>();
            eventoId = evento!.Id;

            // 6 participantes tentam se inscrever ao mesmo tempo para 2 vagas
            var tarefas = participantes.Select(async p =>
            {
                using var client = factory.CreateClient();
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", p.Token);
                var resp = await client.PostAsync($"/api/eventos/{eventoId}/inscrever", null);
                return (p.Usuario.Id, p.Token, resp.StatusCode);
            });

            var resultados = await Task.WhenAll(tarefas);
            var vencedores = resultados.Where(r => r.StatusCode == HttpStatusCode.OK).ToList();
            var bloqueados = resultados.Where(r => r.StatusCode == HttpStatusCode.UnprocessableEntity).ToList();

            Assert.Equal(2, vencedores.Count);
            Assert.Equal(4, bloqueados.Count);

            // Tentar reduzir vagas para 1 com 2 confirmados deve falhar (422)
            var respReduzirInvalido = await clientAdmin.PutAsJsonAsync($"/api/eventos/{eventoId}", new AtualizarEventoAulaRequest(
                "Evento Vagas IT",
                "Teste E2E de capacidade máxima",
                "Sala Vagas",
                agora.AddHours(1),
                agora.AddHours(3),
                ToleranciaMinutosAntes: 15,
                ToleranciaMinutosDepois: 30,
                CapacidadeMaxima: 1,
                Apresentador: "Prof. Vagas"));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, respReduzirInvalido.StatusCode);

            // Um vencedor desfaz a inscrição -> agora reduzir vagas para 1 deve funcionar (200)
            using (var clientVencedor = factory.CreateClient())
            {
                clientVencedor.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", vencedores[0].Token);
                var respCancelar = await clientVencedor.DeleteAsync($"/api/eventos/{eventoId}/inscrever");
                Assert.Equal(HttpStatusCode.OK, respCancelar.StatusCode);
            }

            var respReduzirValido = await clientAdmin.PutAsJsonAsync($"/api/eventos/{eventoId}", new AtualizarEventoAulaRequest(
                "Evento Vagas IT",
                "Teste E2E de capacidade máxima",
                "Sala Vagas",
                agora.AddHours(1),
                agora.AddHours(3),
                ToleranciaMinutosAntes: 15,
                ToleranciaMinutosDepois: 30,
                CapacidadeMaxima: 1,
                Apresentador: "Prof. Vagas"));
            Assert.Equal(HttpStatusCode.OK, respReduzirValido.StatusCode);

            // Com 1/1 vaga ocupada, outro participante não consegue se inscrever
            using (var clientBloqueado = factory.CreateClient())
            {
                clientBloqueado.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bloqueados[0].Token);
                var respLotado = await clientBloqueado.PostAsync($"/api/eventos/{eventoId}/inscrever", null);
                Assert.Equal(HttpStatusCode.UnprocessableEntity, respLotado.StatusCode);
            }
        }
        finally
        {
            await LimparDadosTesteAsync(
                usuarioIds: [admin.Id, .. participantes.Select(p => p.Usuario.Id)],
                eventoIds: eventoId.HasValue ? [eventoId.Value] : []);
        }
    }

    [Fact]
    public async Task ReaberturaTemporariaManual_AposExpiracao_DeveLiberarInscricaoCheckInEReencerrarAoExpirarNoPostgreSql()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var (participante1, tokenParticipante1) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        var (participante2, tokenParticipante2) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        Guid? eventoId = null;

        try
        {
            using var clientAdmin = factory.CreateClient();
            clientAdmin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);

            using var clientPart1 = factory.CreateClient();
            clientPart1.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenParticipante1);

            using var clientPart2 = factory.CreateClient();
            clientPart2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenParticipante2);

            var agora = DateTime.UtcNow;
            var fimOriginal = agora.AddMinutes(-30);

            // 1. Cria evento já expirado (terminou há 30 min com Tol. Depois = 5 min)
            var respCriar = await clientAdmin.PostAsJsonAsync("/api/eventos", new CriarEventoAulaRequest(
                "Evento Reabertura Manual IT",
                "Teste E2E de reabertura manual por tempo determinado",
                "Auditório Central",
                agora.AddHours(-2),
                fimOriginal,
                ToleranciaMinutosAntes: 15,
                ToleranciaMinutosDepois: 5,
                CapacidadeMaxima: 10,
                Apresentador: "Prof. Reabertura"));
            Assert.Equal(HttpStatusCode.Created, respCriar.StatusCode);
            var criado = await respCriar.Content.ReadFromJsonAsync<EventoAulaResponse>();
            eventoId = criado!.Id;

            // Listagem encerra automaticamente o evento expirado
            var listaInicial = await clientAdmin.GetFromJsonAsync<List<EventoAulaResponse>>("/api/eventos/gerenciar");
            Assert.Equal(EnumStatusEvento.Encerrado, listaInicial!.First(e => e.Id == eventoId).Status);

            // Participante não pode se inscrever nem reabrir (403)
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await clientPart1.PostAsync($"/api/eventos/{eventoId}/inscrever", null)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await clientPart1.PatchAsJsonAsync(
                $"/api/eventos/{eventoId}/reabrir-temporariamente",
                new ReabrirEventoTemporariamenteRequest(30))).StatusCode);

            // Reabertura padrão falha porque o prazo expirou; minutos inválidos retornam 422
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/reabrir", null)).StatusCode);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await clientAdmin.PatchAsJsonAsync(
                $"/api/eventos/{eventoId}/reabrir-temporariamente",
                new ReabrirEventoTemporariamenteRequest(0))).StatusCode);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await clientAdmin.PatchAsJsonAsync(
                $"/api/eventos/{eventoId}/reabrir-temporariamente",
                new ReabrirEventoTemporariamenteRequest(1441))).StatusCode);

            // 2. Admin reabre manualmente por 20 minutos
            var respReabrirTemp = await clientAdmin.PatchAsJsonAsync(
                $"/api/eventos/{eventoId}/reabrir-temporariamente",
                new ReabrirEventoTemporariamenteRequest(20));
            Assert.Equal(HttpStatusCode.OK, respReabrirTemp.StatusCode);

            var reaberto = await respReabrirTemp.Content.ReadFromJsonAsync<EventoAulaResponse>();
            Assert.NotNull(reaberto);
            Assert.Equal(EnumStatusEvento.EmAndamento, reaberto!.Status);
            Assert.NotNull(reaberto.DataHoraLimiteReabertura);
            Assert.True(reaberto.DataHoraLimiteReabertura!.Value > DateTime.UtcNow.AddMinutes(18));
            // Preserva o horário original de término (tolerando arredondamento de microssegundos do PostgreSQL)
            Assert.True((criado.DataHoraFim - reaberto.DataHoraFim).Duration() < TimeSpan.FromMilliseconds(1));

            // 3. Durante a reabertura temporária, o evento volta para o Portal, aceita inscrição e check-in
            var abertos = await clientPart1.GetFromJsonAsync<List<EventoAulaResponse>>("/api/eventos");
            Assert.Contains(abertos!, e => e.Id == eventoId && e.DataHoraLimiteReabertura is not null);

            Assert.Equal(HttpStatusCode.OK, (await clientPart1.PostAsync($"/api/eventos/{eventoId}/inscrever", null)).StatusCode);

            var respCheckIn = await clientAdmin.PostAsJsonAsync(
                $"/api/eventos/{eventoId}/check-in/manual",
                new CheckInFallbackManualRequest(participante1.Documento));
            Assert.Equal(HttpStatusCode.OK, respCheckIn.StatusCode);

            // 4. Quando o prazo temporário vence, o evento volta automaticamente para Encerrado e bloqueia novas inscrições
            using (var scope = factory.Services.CreateScope())
            {
                var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
                var prazoVencido = DateTime.UtcNow.AddMinutes(-1);
                await db.EventosAulas
                    .Where(e => e.Id == eventoId.Value)
                    .ExecuteUpdateAsync(s => s.SetProperty(e => e.DataHoraLimiteReabertura, prazoVencido));
            }

            var listaAposVencer = await clientAdmin.GetFromJsonAsync<List<EventoAulaResponse>>("/api/eventos/gerenciar");
            Assert.Equal(EnumStatusEvento.Encerrado, listaAposVencer!.First(e => e.Id == eventoId).Status);

            var abertosAposVencer = await clientPart2.GetFromJsonAsync<List<EventoAulaResponse>>("/api/eventos");
            Assert.DoesNotContain(abertosAposVencer!, e => e.Id == eventoId);

            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await clientPart2.PostAsync($"/api/eventos/{eventoId}/inscrever", null)).StatusCode);
        }
        finally
        {
            await LimparDadosTesteAsync(
                usuarioIds: [admin.Id, participante1.Id, participante2.Id],
                eventoIds: eventoId.HasValue ? [eventoId.Value] : []);
        }
    }

    [Fact]
    public async Task Login_Health_Presencas_RelatorioPdf_E_ExclusaoEvento_DevemFuncionarDePontaAPontaNoPostgreSql()
    {
        var (admin, tokenAdmin) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Administrador);
        var (participanteAtivo, tokenAtivo) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        var (participanteCancelado, tokenCancelado) = await CriarUsuarioNoBancoAsync(EnumPerfilUsuario.Participante);
        Guid? eventoId = null;

        try
        {
            using var clientPublico = factory.CreateClient();

            // 1. Healthchecks
            Assert.Equal(HttpStatusCode.OK, (await clientPublico.GetAsync("/health/live")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await clientPublico.GetAsync("/health")).StatusCode);

            // 2. Login válido e inválido
            var respLoginOk = await clientPublico.PostAsJsonAsync(
                "/api/autenticacao/login",
                new LoginRequest(admin.Email, "SenhaSegura123!"));
            Assert.Equal(HttpStatusCode.OK, respLoginOk.StatusCode);
            var authLogin = await respLoginOk.Content.ReadFromJsonAsync<AuthResponse>();
            Assert.NotNull(authLogin);
            Assert.False(string.IsNullOrWhiteSpace(authLogin!.Token));

            var respLoginInvalido = await clientPublico.PostAsJsonAsync(
                "/api/autenticacao/login",
                new LoginRequest(admin.Email, "SenhaIncorreta!"));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, respLoginInvalido.StatusCode);

            using var clientAdmin = factory.CreateClient();
            clientAdmin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAdmin);
            using var clientAtivo = factory.CreateClient();
            clientAtivo.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenAtivo);
            using var clientCancelado = factory.CreateClient();
            clientCancelado.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenCancelado);

            // 3. Cria evento ativo, inscreve 2 participantes e 1 desfaz inscrição
            var agora = DateTime.UtcNow;
            var respCriar = await clientAdmin.PostAsJsonAsync("/api/eventos", new CriarEventoAulaRequest(
                "Evento PDF e Exclusão IT",
                "Validação ponta a ponta de relatório PDF, presenças e exclusão",
                "Auditório 01",
                agora.AddMinutes(-10),
                agora.AddHours(2),
                15,
                30,
                40,
                "Prof. Relatório"));
            Assert.Equal(HttpStatusCode.Created, respCriar.StatusCode);
            eventoId = (await respCriar.Content.ReadFromJsonAsync<EventoAulaResponse>())!.Id;

            Assert.Equal(HttpStatusCode.OK, (await clientAtivo.PostAsync($"/api/eventos/{eventoId}/inscrever", null)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await clientCancelado.PostAsync($"/api/eventos/{eventoId}/inscrever", null)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await clientCancelado.DeleteAsync($"/api/eventos/{eventoId}/inscrever")).StatusCode);

            Assert.Equal(HttpStatusCode.NoContent, (await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/iniciar", null)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await clientAdmin.PostAsJsonAsync(
                $"/api/eventos/{eventoId}/check-in/manual",
                new CheckInFallbackManualRequest(participanteAtivo.Documento))).StatusCode);

            // 4. Consulta de presenças deve listar somente a inscrição confirmada
            var presencas = await clientAdmin.GetFromJsonAsync<List<InscritoPresencaDto>>($"/api/eventos/{eventoId}/presencas");
            Assert.NotNull(presencas);
            Assert.Single(presencas!);
            Assert.Equal(participanteAtivo.Id, presencas[0].UsuarioId);
            Assert.True(presencas[0].Presente);
            Assert.Equal("ManualFallback", presencas[0].MetodoCheckIn);

            // 5. Geração de relatório PDF real (cabeçalho %PDF-)
            var respPdf = await clientAdmin.GetAsync($"/api/eventos/{eventoId}/relatorio-pdf");
            Assert.Equal(HttpStatusCode.OK, respPdf.StatusCode);
            Assert.Equal("application/pdf", respPdf.Content.Headers.ContentType?.MediaType);
            var pdfBytes = await respPdf.Content.ReadAsByteArrayAsync();
            Assert.True(pdfBytes.Length > 500);
            Assert.Equal("%PDF-", Encoding.ASCII.GetString(pdfBytes, 0, 5));

            // 6. Exclusão bloqueada enquanto aberto (422) e liberada após encerrar (204)
            Assert.Equal(HttpStatusCode.UnprocessableEntity, (await clientAdmin.DeleteAsync($"/api/eventos/{eventoId}")).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await clientAdmin.PatchAsync($"/api/eventos/{eventoId}/encerrar", null)).StatusCode);
            Assert.Equal(HttpStatusCode.NoContent, (await clientAdmin.DeleteAsync($"/api/eventos/{eventoId}")).StatusCode);

            using var scope = factory.Services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
            Assert.False(await db.EventosAulas.AnyAsync(e => e.Id == eventoId.Value));
            eventoId = null;
        }
        finally
        {
            await LimparDadosTesteAsync(
                usuarioIds: [admin.Id, participanteAtivo.Id, participanteCancelado.Id],
                eventoIds: eventoId.HasValue ? [eventoId.Value] : []);
        }
    }

    [Fact]
    public async Task DemoSeed_DevePopularAdmin120Participantes3EventosDeFormaIdempotenteEProntaParaDemo()
    {
        ResultadoDemoSeed primeiraExecucao;
        ResultadoDemoSeed segundaExecucao;

        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<OlharPresenteDbContext>();
            var criptografia = scope.ServiceProvider.GetRequiredService<IServicoCriptografiaSenha>();

            primeiraExecucao = await InicializadorDadosDemo.ExecutarAsync(db, criptografia);
            segundaExecucao = await InicializadorDadosDemo.ExecutarAsync(db, criptografia);
        }

        Assert.Equal(120, primeiraExecucao.TotalParticipantesDemo);
        Assert.Equal(3, primeiraExecucao.TotalEventosDemo);

        // 2ª execução deve ser 100% idempotente sem duplicar nada
        Assert.Equal(0, segundaExecucao.ParticipantesCriados);
        Assert.Equal(0, segundaExecucao.EventosCriados);
        Assert.Equal(0, segundaExecucao.InscricoesCriadas);
        Assert.Equal(0, segundaExecucao.PresencasCriadas);

        // Login do Admin Demo e verificação dos 3 eventos via API HTTP
        using var client = factory.CreateClient();
        var respLogin = await client.PostAsJsonAsync(
            "/api/autenticacao/login",
            new LoginRequest(InicializadorDadosDemo.EmailAdminDemo, InicializadorDadosDemo.SenhaPadraoDemo));
        Assert.Equal(HttpStatusCode.OK, respLogin.StatusCode);

        var auth = await respLogin.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(auth);
        Assert.Equal(EnumPerfilUsuario.Administrador, auth!.Perfil);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        var eventos = await client.GetFromJsonAsync<List<EventoAulaResponse>>("/api/eventos/gerenciar");
        Assert.NotNull(eventos);

        var emAndamento = eventos!.First(e => e.Titulo == InicializadorDadosDemo.TituloEventoEmAndamento);
        var agendado = eventos.First(e => e.Titulo == InicializadorDadosDemo.TituloEventoAgendado);
        var encerrado = eventos.First(e => e.Titulo == InicializadorDadosDemo.TituloEventoEncerrado);

        Assert.Equal(EnumStatusEvento.EmAndamento, emAndamento.Status);
        Assert.Equal(95, emAndamento.TotalInscritos);
        Assert.Equal(120, emAndamento.CapacidadeMaxima);

        Assert.Equal(EnumStatusEvento.Agendado, agendado.Status);
        Assert.Equal(58, agendado.TotalInscritos);
        Assert.Equal(60, agendado.CapacidadeMaxima);

        Assert.Equal(EnumStatusEvento.Encerrado, encerrado.Status);
        Assert.Equal(74, encerrado.TotalInscritos);
        Assert.Equal(80, encerrado.CapacidadeMaxima);
    }

    [Fact]
    public async Task CadastroAdministrador_ComCodigoInvalidoDeveFalharEComCodigoValidoDevePermitirAcessoAdmin()
    {
        using var client = factory.CreateClient();
        var sufixo = Guid.NewGuid().ToString("N")[..10];
        var email = $"it_adm_{sufixo}@teste.com";
        var doc = $"ITADM{sufixo}";
        Guid? adminCriadoId = null;

        try
        {
            var respInvalido = await client.PostAsJsonAsync(
                "/api/autenticacao/registrar-administrador",
                new RegistrarAdministradorRequest("Admin IT", email, doc, "SenhaSegura123!", "CODIGO-ERRADO"));
            Assert.Equal(HttpStatusCode.UnprocessableEntity, respInvalido.StatusCode);

            var respValido = await client.PostAsJsonAsync(
                "/api/autenticacao/registrar-administrador",
                new RegistrarAdministradorRequest("Admin IT", email, doc, "SenhaSegura123!", "CODIGO-ADMIN-TESTE-IT"));
            Assert.Equal(HttpStatusCode.Created, respValido.StatusCode);

            var auth = await respValido.Content.ReadFromJsonAsync<AuthResponse>();
            Assert.NotNull(auth);
            adminCriadoId = auth!.UsuarioId;
            Assert.Equal(EnumPerfilUsuario.Administrador, auth.Perfil);

            // Token recebido deve acessar rotas administrativas imediatamente
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
            var respAdmin = await client.GetAsync("/api/eventos/gerenciar");
            Assert.Equal(HttpStatusCode.OK, respAdmin.StatusCode);
        }
        finally
        {
            await LimparDadosTesteAsync(usuarioIds: adminCriadoId.HasValue ? [adminCriadoId.Value] : []);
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
