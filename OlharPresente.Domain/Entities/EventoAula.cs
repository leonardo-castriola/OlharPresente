using System.Text.RegularExpressions;
using OlharPresente.Domain.Enums;
using OlharPresente.Domain.Exceptions;

namespace OlharPresente.Domain.Entities;

public class EventoAula
{
    public const int TamanhoMaximoTitulo = 150;
    public const int TamanhoMaximoLocal = 150;
    public const int TamanhoMaximoDescricao = 1000;
    public const int TamanhoMaximoApresentador = 150;
    public const int MinutosMinimosReaberturaTemporaria = 1;
    public const int MinutosMaximosReaberturaTemporaria = 1440;
    public const int TamanhoMaximoTotemImagemBase64 = 4_000_000;
    public const string TotemCorFundoPadrao = "#0f172a";
    public const string TotemAjusteImagemPadrao = "cover";
    public const string TotemModoOperacaoPadrao = "atendente";
    public const int TotemCooldownSegundosPadrao = 4;

    private static readonly Regex RegexCorHex = new("^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$", RegexOptions.Compiled);
    private static readonly string[] PrefixosImagemDataUrlPermitidos =
    [
        "data:image/png;base64,",
        "data:image/jpeg;base64,",
        "data:image/webp;base64,"
    ];

    public Guid Id { get; private set; }
    public Guid OrganizadorId { get; private set; }
    public string Titulo { get; private set; } = string.Empty;
    public string Descricao { get; private set; } = string.Empty;
    public string Local { get; private set; } = string.Empty;
    public string Apresentador { get; private set; } = string.Empty;
    public DateTime DataHoraInicio { get; private set; }
    public DateTime DataHoraFim { get; private set; }
    public int ToleranciaMinutosAntes { get; private set; }
    public int ToleranciaMinutosDepois { get; private set; }
    public int CapacidadeMaxima { get; private set; }
    public EnumStatusEvento Status { get; private set; }
    public DateTime? DataHoraLimiteReabertura { get; private set; }
    public string? TotemImagemBase64 { get; private set; }
    public string TotemAjusteImagem { get; private set; } = TotemAjusteImagemPadrao;
    public string TotemCorFundo { get; private set; } = TotemCorFundoPadrao;
    public string TotemModoOperacao { get; private set; } = TotemModoOperacaoPadrao;
    public int TotemCooldownSegundos { get; private set; } = TotemCooldownSegundosPadrao;

    private readonly List<Inscricao> _inscricoes = [];
    public IReadOnlyCollection<Inscricao> Inscricoes => _inscricoes.AsReadOnly();

    private EventoAula() { }

    public EventoAula(
        Guid organizadorId,
        string titulo,
        string descricao,
        string local,
        DateTime dataHoraInicio,
        DateTime dataHoraFim,
        int toleranciaMinutosAntes,
        int toleranciaMinutosDepois,
        int capacidadeMaxima,
        string apresentador = "")
    {
        Id = Guid.NewGuid();
        OrganizadorId = organizadorId;
        AplicarDados(
            titulo,
            descricao,
            local,
            apresentador,
            dataHoraInicio,
            dataHoraFim,
            toleranciaMinutosAntes,
            toleranciaMinutosDepois,
            capacidadeMaxima);
        Status = EnumStatusEvento.Agendado;
    }

    public void AtualizarDados(
        string titulo,
        string descricao,
        string local,
        DateTime dataHoraInicio,
        DateTime dataHoraFim,
        int toleranciaMinutosAntes,
        int toleranciaMinutosDepois,
        int capacidadeMaxima,
        string apresentador = "")
    {
        if (Status == EnumStatusEvento.Encerrado || Status == EnumStatusEvento.Cancelado)
            throw new RegraNegocioException("Não é possível alterar um evento encerrado ou cancelado.");

        var totalConfirmadas = _inscricoes.Count(i => i.Status == EnumStatusInscricao.Confirmada);
        if (capacidadeMaxima < totalConfirmadas)
            throw new RegraNegocioException($"A capacidade máxima não pode ser menor que o total de inscritos confirmados ({totalConfirmadas}).");

        AplicarDados(
            titulo,
            descricao,
            local,
            apresentador,
            dataHoraInicio,
            dataHoraFim,
            toleranciaMinutosAntes,
            toleranciaMinutosDepois,
            capacidadeMaxima);
    }

    private void AplicarDados(
        string titulo,
        string descricao,
        string local,
        string apresentador,
        DateTime dataHoraInicio,
        DateTime dataHoraFim,
        int toleranciaMinutosAntes,
        int toleranciaMinutosDepois,
        int capacidadeMaxima)
    {
        if (string.IsNullOrWhiteSpace(titulo))
            throw new RegraNegocioException("O título do evento ou aula é obrigatório.");

        var tituloNormalizado = titulo.Trim();
        var localNormalizado = local?.Trim() ?? string.Empty;
        var descricaoNormalizada = descricao?.Trim() ?? string.Empty;
        var apresentadorNormalizado = apresentador?.Trim() ?? string.Empty;

        if (tituloNormalizado.Length > TamanhoMaximoTitulo)
            throw new RegraNegocioException($"O título do evento ou aula deve ter no máximo {TamanhoMaximoTitulo} caracteres.");

        if (localNormalizado.Length > TamanhoMaximoLocal)
            throw new RegraNegocioException($"O local do evento ou aula deve ter no máximo {TamanhoMaximoLocal} caracteres.");

        if (descricaoNormalizada.Length > TamanhoMaximoDescricao)
            throw new RegraNegocioException($"A descrição do evento ou aula deve ter no máximo {TamanhoMaximoDescricao} caracteres.");

        if (apresentadorNormalizado.Length > TamanhoMaximoApresentador)
            throw new RegraNegocioException($"O apresentador/palestrante deve ter no máximo {TamanhoMaximoApresentador} caracteres.");

        var inicioUtc = NormalizarUtc(dataHoraInicio);
        var fimUtc = NormalizarUtc(dataHoraFim);

        if (fimUtc <= inicioUtc)
            throw new RegraNegocioException("A data/hora de término deve ser posterior ao início.");

        if (toleranciaMinutosAntes < 0)
            throw new RegraNegocioException("A tolerância antes do início não pode ser negativa.");

        if (toleranciaMinutosDepois < 0)
            throw new RegraNegocioException("A tolerância depois do término não pode ser negativa.");

        if (capacidadeMaxima <= 0)
            throw new RegraNegocioException("A capacidade máxima deve ser maior que zero.");

        Titulo = tituloNormalizado;
        Descricao = descricaoNormalizada;
        Local = localNormalizado;
        Apresentador = apresentadorNormalizado;
        DataHoraInicio = inicioUtc;
        DataHoraFim = fimUtc;
        ToleranciaMinutosAntes = toleranciaMinutosAntes;
        ToleranciaMinutosDepois = toleranciaMinutosDepois;
        CapacidadeMaxima = capacidadeMaxima;
    }

    public DateTime ObterInicioJanelaCheckInUtc() => DataHoraInicio.AddMinutes(-ToleranciaMinutosAntes);

    public DateTime ObterFimJanelaCheckInUtc()
    {
        var limitePadrao = DataHoraFim.AddMinutes(ToleranciaMinutosDepois);
        if (DataHoraLimiteReabertura.HasValue && DataHoraLimiteReabertura.Value > limitePadrao)
            return DataHoraLimiteReabertura.Value;

        return limitePadrao;
    }

    public bool JanelaCheckInAindaNaoAbriu(DateTime agoraUtc)
        => NormalizarUtc(agoraUtc) < ObterInicioJanelaCheckInUtc();

    public bool PrazoValidacaoExpirado(DateTime agoraUtc)
        => NormalizarUtc(agoraUtc) > ObterFimJanelaCheckInUtc();

    public void IniciarEvento() => IniciarEvento(DateTime.UtcNow);

    public void IniciarEvento(DateTime agoraUtc)
    {
        if (Status == EnumStatusEvento.Cancelado || Status == EnumStatusEvento.Encerrado)
            throw new RegraNegocioException("Não é possível iniciar um evento encerrado ou cancelado.");

        if (PrazoValidacaoExpirado(agoraUtc))
            throw new RegraNegocioException("Não é possível abrir a portaria pois o prazo limite para validação de presença deste evento já expirou.");

        Status = EnumStatusEvento.EmAndamento;
    }

    public void EncerrarEvento()
    {
        if (Status == EnumStatusEvento.Cancelado)
            throw new RegraNegocioException("Um evento cancelado não pode ser encerrado.");

        Status = EnumStatusEvento.Encerrado;
    }

    public bool PodeSerReaberto(DateTime agoraUtc)
    {
        if (Status != EnumStatusEvento.Encerrado)
            return false;

        return !PrazoValidacaoExpirado(agoraUtc);
    }

    public void ReabrirEvento(DateTime agoraUtc)
    {
        if (Status != EnumStatusEvento.Encerrado)
            throw new RegraNegocioException("Apenas eventos encerrados podem ser reabertos.");

        if (PrazoValidacaoExpirado(agoraUtc))
            throw new RegraNegocioException("Não é possível reabrir o evento pois o prazo limite para validação de presença já expirou.");

        Status = EnumStatusEvento.EmAndamento;
    }

    public void ReabrirPorTempoDeterminado(DateTime agoraUtc, int minutosAdicionais)
    {
        if (Status != EnumStatusEvento.Encerrado)
            throw new RegraNegocioException("Apenas eventos encerrados podem ser reabertos.");

        if (minutosAdicionais < MinutosMinimosReaberturaTemporaria || minutosAdicionais > MinutosMaximosReaberturaTemporaria)
            throw new RegraNegocioException(
                $"Informe um tempo de reabertura entre {MinutosMinimosReaberturaTemporaria} e {MinutosMaximosReaberturaTemporaria} minutos.");

        var referenciaUtc = NormalizarUtc(agoraUtc);
        var novoLimite = referenciaUtc.AddMinutes(minutosAdicionais);
        var limiteAtual = ObterFimJanelaCheckInUtc();

        DataHoraLimiteReabertura = novoLimite > limiteAtual ? novoLimite : limiteAtual;
        Status = EnumStatusEvento.EmAndamento;
    }

    public void ValidarExclusao()
    {
        if (Status != EnumStatusEvento.Encerrado)
            throw new RegraNegocioException("Os dados do evento só podem ser excluídos após o encerramento do evento.");
    }

    public void AtualizarVisualTotem(
        string? imagemBase64,
        string? ajusteImagem,
        string? corFundo,
        string? modoOperacao,
        int? cooldownSegundos)
    {
        if (string.IsNullOrWhiteSpace(imagemBase64))
        {
            TotemImagemBase64 = null;
        }
        else
        {
            var imagemNormalizada = imagemBase64.Trim();
            if (imagemNormalizada.Length > TamanhoMaximoTotemImagemBase64)
                throw new RegraNegocioException("A imagem do totem excede o tamanho máximo permitido (~3 MB).");

            var prefixoValido = PrefixosImagemDataUrlPermitidos.Any(p =>
                imagemNormalizada.StartsWith(p, StringComparison.OrdinalIgnoreCase));

            if (!prefixoValido)
                throw new RegraNegocioException("Formato de imagem inválido para o totem. Utilize PNG, JPEG ou WebP.");

            TotemImagemBase64 = imagemNormalizada;
        }

        TotemAjusteImagem = string.Equals(ajusteImagem?.Trim(), "contain", StringComparison.OrdinalIgnoreCase)
            ? "contain"
            : TotemAjusteImagemPadrao;

        var corNormalizada = corFundo?.Trim();
        TotemCorFundo = !string.IsNullOrWhiteSpace(corNormalizada) && RegexCorHex.IsMatch(corNormalizada)
            ? corNormalizada.ToLowerInvariant()
            : TotemCorFundoPadrao;

        TotemModoOperacao = string.Equals(modoOperacao?.Trim(), "autoatendimento", StringComparison.OrdinalIgnoreCase)
            ? "autoatendimento"
            : TotemModoOperacaoPadrao;

        TotemCooldownSegundos = cooldownSegundos is 3 or 6
            ? cooldownSegundos.Value
            : TotemCooldownSegundosPadrao;
    }

    public void ValidarJanelaCheckIn(DateTime agoraUtc)
    {
        if (Status != EnumStatusEvento.EmAndamento)
            throw new RegraNegocioException("O check-in só é permitido enquanto o evento estiver em andamento.");

        var referenciaUtc = NormalizarUtc(agoraUtc);
        var inicioPermitido = ObterInicioJanelaCheckInUtc();
        var fimPermitido = ObterFimJanelaCheckInUtc();

        if (referenciaUtc < inicioPermitido)
            throw new RegraNegocioException(
                $"Fora da janela de horário permitida: o check-in ainda não foi liberado (abre {ToleranciaMinutosAntes} min antes do início do evento).");

        if (referenciaUtc > fimPermitido)
        {
            if (DataHoraLimiteReabertura.HasValue && DataHoraLimiteReabertura.Value >= fimPermitido)
                throw new RegraNegocioException(
                    "Fora da janela de horário permitida: o prazo estendido de reabertura temporária já encerrou.");

            throw new RegraNegocioException(
                $"Fora da janela de horário permitida: o prazo limite para registro de presença já encerrou (tolerância de {ToleranciaMinutosDepois} min após o término).");
        }
    }

    private static DateTime NormalizarUtc(DateTime valor) => valor.Kind switch
    {
        DateTimeKind.Utc => valor,
        DateTimeKind.Local => valor.ToUniversalTime(),
        _ => DateTime.SpecifyKind(valor, DateTimeKind.Utc)
    };
}