using Microsoft.EntityFrameworkCore;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using OlharPresente.Infrastructure.Persistence.Context;

namespace OlharPresente.Infrastructure.Persistence.Seed;

public sealed record ResultadoDemoSeed(
    Guid AdministradorId,
    int ParticipantesCriados,
    int TotalParticipantesDemo,
    int EventosCriados,
    int TotalEventosDemo,
    int InscricoesCriadas,
    int PresencasCriadas);

public static class InicializadorDadosDemo
{
    public const string EmailAdminDemo = "admin@olharpresente.demo";
    public const string DocumentoAdminDemo = "00000000001";
    public const string NomeAdminDemo = "Leonardo Castriola (Admin Demo)";
    public const string SenhaPadraoDemo = "Demo@1234";
    public const int TotalParticipantesDemo = 120;
    public const int TotalBiometriasDemo = 85;

    public const string TituloEventoEmAndamento = "Summit OlharPresente: Arquitetura .NET 11 & IA Facial";
    public const string TituloEventoAgendado = "Workshop Prático: Angular 22, Signals e Biometria LGPD";
    public const string TituloEventoEncerrado = "Seminário de Visão Computacional com InsightFace e pgvector";

    private static readonly string[] PrimeirosNomes =
    [
        "Ana Clara", "Bruno Henrique", "Camila Beatriz", "Daniel Augusto", "Eduarda Cristina",
        "Felipe Gabriel", "Gabriela Fernanda", "Henrique Matheus", "Isabela Sofia", "João Pedro",
        "Karina Helena", "Lucas Vinícius", "Mariana Vitória", "Nathan Rafael", "Olívia Luísa",
        "Paulo Ricardo", "Rafaela Letícia", "Samuel Otávio", "Thiago Alexandre", "Vitória Manoela"
    ];

    private static readonly string[] Sobrenomes =
    [
        "Silva", "Costa", "Oliveira", "Rodrigues", "Almeida", "Ferreira"
    ];

    public static string GerarNomeParticipante(int indiceUmBase)
    {
        var idx = Math.Max(0, indiceUmBase - 1);
        var primeiro = PrimeirosNomes[idx % PrimeirosNomes.Length];
        var sobrenome = Sobrenomes[(idx / PrimeirosNomes.Length) % Sobrenomes.Length];
        return $"{primeiro} {sobrenome}";
    }

    public static string GerarEmailParticipante(int indiceUmBase)
        => $"participante{indiceUmBase:000}@olharpresente.demo";

    public static string GerarDocumentoParticipante(int indiceUmBase)
        => $"10000000{indiceUmBase:000}";

    public static float[] GerarVetorFacialDeterministico(int indiceUmBase)
    {
        var vetor = new float[512];
        var idxA = (indiceUmBase * 3) % 512;
        var idxB = (indiceUmBase * 7 + 19) % 512;
        var idxC = (indiceUmBase * 11 + 53) % 512;

        vetor[idxA] = 0.80f;
        vetor[idxB] = 0.50f;
        vetor[idxC] = 0.3316625f;

        // Normaliza L2 para manter compatibilidade com similaridade de cosseno no pgvector
        var norma = MathF.Sqrt(vetor.Sum(v => v * v));
        if (norma > 0)
        {
            for (var i = 0; i < vetor.Length; i++)
            {
                vetor[i] /= norma;
            }
        }

        return vetor;
    }

    public static async Task<ResultadoDemoSeed> ExecutarAsync(
        OlharPresenteDbContext db,
        IServicoCriptografiaSenha criptografia,
        bool atualizarHorariosNaInicializacao = true,
        DateTime? referenciaUtc = null,
        CancellationToken cancellationToken = default)
    {
        var agoraUtc = referenciaUtc.HasValue
            ? DateTime.SpecifyKind(referenciaUtc.Value, DateTimeKind.Utc)
            : DateTime.UtcNow;

        var senhaHashCompartilhada = criptografia.GerarHash(SenhaPadraoDemo);

        // 1. Administrador Demo (idempotente)
        var admin = await db.Usuarios.FirstOrDefaultAsync(u => u.Email == EmailAdminDemo, cancellationToken);
        if (admin is null)
        {
            admin = new Usuario(
                NomeAdminDemo,
                EmailAdminDemo,
                DocumentoAdminDemo,
                senhaHashCompartilhada,
                EnumPerfilUsuario.Administrador);
            await db.Usuarios.AddAsync(admin, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
        }
        else if (admin.Perfil != EnumPerfilUsuario.Administrador)
        {
            admin.AlterarPerfil(EnumPerfilUsuario.Administrador);
            await db.SaveChangesAsync(cancellationToken);
        }

        // 2. 120 Participantes Demo (idempotente, em lote)
        var emailsDemo = Enumerable.Range(1, TotalParticipantesDemo)
            .Select(GerarEmailParticipante)
            .ToList();

        var existentesPorEmail = await db.Usuarios
            .Where(u => emailsDemo.Contains(u.Email))
            .ToDictionaryAsync(u => u.Email, cancellationToken);

        var novosParticipantes = new List<Usuario>();
        var participantesOrdenados = new List<Usuario>(TotalParticipantesDemo);

        for (var i = 1; i <= TotalParticipantesDemo; i++)
        {
            var email = GerarEmailParticipante(i);
            if (existentesPorEmail.TryGetValue(email, out var existente))
            {
                participantesOrdenados.Add(existente);
                continue;
            }

            var novo = new Usuario(
                GerarNomeParticipante(i),
                email,
                GerarDocumentoParticipante(i),
                senhaHashCompartilhada,
                EnumPerfilUsuario.Participante);
            novosParticipantes.Add(novo);
            participantesOrdenados.Add(novo);
        }

        if (novosParticipantes.Count > 0)
        {
            await db.Usuarios.AddRangeAsync(novosParticipantes, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
        }

        // 3. Biometrias sintéticas + trilha LGPD para os primeiros 85 participantes (deixando 35 livres para demo de cadastro)
        var idsComBiometriaDesejada = participantesOrdenados
            .Take(TotalBiometriasDemo)
            .Select(p => p.Id)
            .ToList();

        var idsJaComBiometria = (await db.BiometriasFaciais
                .Where(b => idsComBiometriaDesejada.Contains(b.UsuarioId))
                .Select(b => b.UsuarioId)
                .ToListAsync(cancellationToken))
            .ToHashSet();

        var novasBiometrias = new List<BiometriaFacial>();
        var novasAuditorias = new List<AuditoriaConsentimentoBiometrico>();

        for (var i = 0; i < TotalBiometriasDemo; i++)
        {
            var participante = participantesOrdenados[i];
            if (idsJaComBiometria.Contains(participante.Id))
                continue;

            var biometria = new BiometriaFacial(
                participante.Id,
                GerarVetorFacialDeterministico(i + 1),
                consentimentoLgpdAceito: true);
            novasBiometrias.Add(biometria);
            novasAuditorias.Add(new AuditoriaConsentimentoBiometrico(
                participante.Id,
                EnumAcaoConsentimento.Concedido,
                biometria.VersaoTermoConsentimento,
                biometria.FinalidadeTratamento,
                observacao: "Cadastro biométrico demonstrativo (ambiente demo).",
                ocorridoEmUtc: agoraUtc));
        }

        if (novasBiometrias.Count > 0)
        {
            await db.BiometriasFaciais.AddRangeAsync(novasBiometrias, cancellationToken);
            await db.AuditoriasConsentimentoBiometrico.AddRangeAsync(novasAuditorias, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
        }

        // 4. 3 Eventos Demo (EmAndamento, Agendado e Encerrado)
        var titulosDemo = new[] { TituloEventoEmAndamento, TituloEventoAgendado, TituloEventoEncerrado };
        var eventosExistentes = await db.EventosAulas
            .Include(e => e.Inscricoes)
            .Where(e => e.OrganizadorId == admin.Id && titulosDemo.Contains(e.Titulo))
            .ToDictionaryAsync(e => e.Titulo, cancellationToken);

        var eventosCriados = 0;
        var inscricoesCriadas = 0;
        var presencasCriadas = 0;

        // Evento 1: EmAndamento (Portaria Aberta — pronto para Totem, Autoatendimento, 10 últimas presenças e check-in ao vivo)
        if (!eventosExistentes.TryGetValue(TituloEventoEmAndamento, out var eventoEmAndamento))
        {
            eventoEmAndamento = new EventoAula(
                admin.Id,
                TituloEventoEmAndamento,
                "Demonstração ao vivo da plataforma OlharPresente com reconhecimento facial LGPD, Totem em tempo real (SignalR), captura automática por aproximação e relatórios em PDF.",
                "Auditório Principal — Bloco A",
                agoraUtc.AddMinutes(-30),
                agoraUtc.AddHours(4),
                toleranciaMinutosAntes: 15,
                toleranciaMinutosDepois: 30,
                capacidadeMaxima: 120,
                apresentador: "Prof. Leonardo Castriola");
            eventoEmAndamento.IniciarEvento(agoraUtc);
            await db.EventosAulas.AddAsync(eventoEmAndamento, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
            eventosCriados++;
        }
        else if (atualizarHorariosNaInicializacao && eventoEmAndamento.Status == EnumStatusEvento.EmAndamento)
        {
            eventoEmAndamento.AtualizarDados(
                eventoEmAndamento.Titulo,
                eventoEmAndamento.Descricao,
                eventoEmAndamento.Local,
                agoraUtc.AddMinutes(-30),
                agoraUtc.AddHours(4),
                eventoEmAndamento.ToleranciaMinutosAntes,
                eventoEmAndamento.ToleranciaMinutosDepois,
                eventoEmAndamento.CapacidadeMaxima,
                eventoEmAndamento.Apresentador);
            await db.SaveChangesAsync(cancellationToken);
        }

        var (ins1, pres1) = await GarantirInscricoesEPresencasAsync(
            db,
            eventoEmAndamento.Id,
            admin.Id,
            participantesOrdenados.Take(95).ToList(),
            totalPresentesFaciais: 50,
            totalPresentesManuais: 12,
            baseCheckInUtc: agoraUtc.AddMinutes(-28),
            intervaloSegundos: 25,
            cancellationToken);
        inscricoesCriadas += ins1;
        presencasCriadas += pres1;

        // Evento 2: Agendado (quase lotado: 58/60 vagas — ideal para demonstrar Tol. Antes, Vagas e Desfazer Inscrição)
        if (!eventosExistentes.TryGetValue(TituloEventoAgendado, out var eventoAgendado))
        {
            eventoAgendado = new EventoAula(
                admin.Id,
                TituloEventoAgendado,
                "Sessão prática sobre Angular 22 zoneless, Signals, acessibilidade WCAG, Light/Dark Mode e fluxo de consentimento biométrico LGPD.",
                "Laboratório de Inovação — Sala 204",
                agoraUtc.AddHours(2),
                agoraUtc.AddHours(5),
                toleranciaMinutosAntes: 15,
                toleranciaMinutosDepois: 30,
                capacidadeMaxima: 60,
                apresentador: "Profa. Mariana Rocha");
            await db.EventosAulas.AddAsync(eventoAgendado, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
            eventosCriados++;
        }
        else if (atualizarHorariosNaInicializacao && eventoAgendado.Status == EnumStatusEvento.Agendado)
        {
            eventoAgendado.AtualizarDados(
                eventoAgendado.Titulo,
                eventoAgendado.Descricao,
                eventoAgendado.Local,
                agoraUtc.AddHours(2),
                agoraUtc.AddHours(5),
                eventoAgendado.ToleranciaMinutosAntes,
                eventoAgendado.ToleranciaMinutosDepois,
                eventoAgendado.CapacidadeMaxima,
                eventoAgendado.Apresentador);
            await db.SaveChangesAsync(cancellationToken);
        }

        var (ins2, pres2) = await GarantirInscricoesEPresencasAsync(
            db,
            eventoAgendado.Id,
            admin.Id,
            participantesOrdenados.Take(58).ToList(),
            totalPresentesFaciais: 0,
            totalPresentesManuais: 0,
            baseCheckInUtc: agoraUtc,
            intervaloSegundos: 30,
            cancellationToken);
        inscricoesCriadas += ins2;
        presencasCriadas += pres2;

        // Evento 3: Encerrado (expirado ontem — pronto para Relatório PDF completo e botão Reabrir +Tempo)
        if (!eventosExistentes.TryGetValue(TituloEventoEncerrado, out var eventoEncerrado))
        {
            eventoEncerrado = new EventoAula(
                admin.Id,
                TituloEventoEncerrado,
                "Seminário técnico apresentando extração de embeddings 512D com InsightFace buffalo_s, busca vetorial HNSW no pgvector e governança de retenção biométrica.",
                "Centro de Convenções — Sala Magna",
                agoraUtc.AddHours(-26),
                agoraUtc.AddHours(-24),
                toleranciaMinutosAntes: 15,
                toleranciaMinutosDepois: 15,
                capacidadeMaxima: 80,
                apresentador: "Dr. André Maia");
            eventoEncerrado.EncerrarEvento();
            await db.EventosAulas.AddAsync(eventoEncerrado, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
            eventosCriados++;
        }

        var (ins3, pres3) = await GarantirInscricoesEPresencasAsync(
            db,
            eventoEncerrado.Id,
            admin.Id,
            participantesOrdenados.Take(74).ToList(),
            totalPresentesFaciais: 56,
            totalPresentesManuais: 10,
            baseCheckInUtc: agoraUtc.AddHours(-26).AddMinutes(-10),
            intervaloSegundos: 45,
            cancellationToken);
        inscricoesCriadas += ins3;
        presencasCriadas += pres3;

        return new ResultadoDemoSeed(
            admin.Id,
            novosParticipantes.Count,
            participantesOrdenados.Count,
            eventosCriados,
            TotalEventosDemo: 3,
            inscricoesCriadas,
            presencasCriadas);
    }

    private static async Task<(int InscricoesCriadas, int PresencasCriadas)> GarantirInscricoesEPresencasAsync(
        OlharPresenteDbContext db,
        Guid eventoId,
        Guid adminId,
        IReadOnlyList<Usuario> participantes,
        int totalPresentesFaciais,
        int totalPresentesManuais,
        DateTime baseCheckInUtc,
        int intervaloSegundos,
        CancellationToken cancellationToken)
    {
        var inscricoesExistentes = await db.Inscricoes
            .Include(i => i.RegistroPresenca)
            .Where(i => i.EventoAulaId == eventoId)
            .ToDictionaryAsync(i => i.UsuarioId, cancellationToken);

        var novasInscricoes = new List<Inscricao>();
        var inscricoesOrdenadas = new List<Inscricao>(participantes.Count);

        foreach (var participante in participantes)
        {
            if (inscricoesExistentes.TryGetValue(participante.Id, out var existente))
            {
                inscricoesOrdenadas.Add(existente);
                continue;
            }

            var nova = new Inscricao(eventoId, participante.Id);
            novasInscricoes.Add(nova);
            inscricoesOrdenadas.Add(nova);
        }

        if (novasInscricoes.Count > 0)
        {
            await db.Inscricoes.AddRangeAsync(novasInscricoes, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
        }

        var totalPresentesDesejado = Math.Min(inscricoesOrdenadas.Count, totalPresentesFaciais + totalPresentesManuais);
        var novasPresencas = new List<RegistroPresenca>();

        for (var i = 0; i < totalPresentesDesejado; i++)
        {
            var inscricao = inscricoesOrdenadas[i];
            if (inscricao.RegistroPresenca is not null)
                continue;

            var horario = baseCheckInUtc.AddSeconds(i * intervaloSegundos);
            if (i < totalPresentesFaciais)
            {
                var confianca = Math.Round(0.78m + ((i % 19) * 0.01m), 4);
                novasPresencas.Add(RegistroPresenca.CriarPorReconhecimentoFacial(inscricao.Id, confianca, horario));
            }
            else
            {
                novasPresencas.Add(RegistroPresenca.CriarPorFallbackManual(inscricao.Id, adminId, horario));
            }
        }

        if (novasPresencas.Count > 0)
        {
            await db.RegistrosPresenca.AddRangeAsync(novasPresencas, cancellationToken);
            await db.SaveChangesAsync(cancellationToken);
        }

        return (novasInscricoes.Count, novasPresencas.Count);
    }
}
