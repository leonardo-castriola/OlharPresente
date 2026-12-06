using System.Globalization;
using OlharPresente.Application.Interfaces;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Enums;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace OlharPresente.Infrastructure.Reports;

public class GeradorRelatorioEventoPdf : IGeradorRelatorioEventoPdf
{
    private static readonly CultureInfo CulturaPtBr = CultureInfo.GetCultureInfo("pt-BR");
    private static readonly TimeZoneInfo FusoBrasilia = ObterFusoBrasilia();

    static GeradorRelatorioEventoPdf()
    {
        QuestPDF.Settings.License = LicenseType.Community;
    }

    public byte[] GerarRelatorioEvento(EventoAula evento)
    {
        var inscritosOrdenados = evento.Inscricoes
            .Where(i => i.Status == EnumStatusInscricao.Confirmada)
            .OrderByDescending(i => i.RegistroPresenca is not null)
            .ThenBy(i => i.Usuario?.NomeCompleto ?? string.Empty, StringComparer.OrdinalIgnoreCase)
            .ToList();

        var totalInscritos = inscritosOrdenados.Count;
        var totalPresentes = inscritosOrdenados.Count(i => i.RegistroPresenca is not null);
        var totalAusentes = totalInscritos - totalPresentes;
        var totalFacial = inscritosOrdenados.Count(i => i.RegistroPresenca?.Metodo == EnumMetodoCheckIn.ReconhecimentoFacial);
        var totalManual = inscritosOrdenados.Count(i => i.RegistroPresenca?.Metodo == EnumMetodoCheckIn.ManualFallback);
        var taxaPresenca = totalInscritos > 0
            ? (double)totalPresentes / totalInscritos * 100.0
            : 0.0;

        var geradoEmLocal = ConverterParaBrasilia(DateTime.UtcNow);
        var inicioLocal = ConverterParaBrasilia(evento.DataHoraInicio);
        var fimLocal = ConverterParaBrasilia(evento.DataHoraFim);

        var documento = Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(1.6f, Unit.Centimetre);
                page.PageColor(Colors.White);
                page.DefaultTextStyle(x => x.FontSize(9.5f).FontColor("#1E293B"));

                page.Header().Element(header => ComporCabecalho(header, geradoEmLocal));

                page.Content().PaddingVertical(12).Column(col =>
                {
                    col.Spacing(14);

                    col.Item().Element(c => ComporCardEvento(c, evento, inicioLocal, fimLocal));
                    col.Item().Element(c => ComporResumoPresencas(
                        c,
                        totalInscritos,
                        evento.CapacidadeMaxima,
                        totalPresentes,
                        totalAusentes,
                        taxaPresenca,
                        totalFacial,
                        totalManual));
                    col.Item().Element(c => ComporTabelaParticipantes(c, inscritosOrdenados));
                });

                page.Footer().AlignCenter().Row(row =>
                {
                    row.RelativeItem().Text("OlharPresente — Controle de Presença por Reconhecimento Facial")
                        .FontSize(8).FontColor("#64748B");

                    row.AutoItem().Text(text =>
                    {
                        text.DefaultTextStyle(x => x.FontSize(8).FontColor("#64748B"));
                        text.Span("Página ");
                        text.CurrentPageNumber();
                        text.Span(" de ");
                        text.TotalPages();
                    });
                });
            });
        });

        return documento.GeneratePdf();
    }

    private static void ComporCabecalho(IContainer container, DateTime geradoEmLocal)
    {
        container
            .Background("#0F172A")
            .CornerRadius(6)
            .PaddingVertical(14)
            .PaddingHorizontal(16)
            .Row(row =>
            {
                row.RelativeItem().Column(col =>
                {
                    col.Item().Text("OlharPresente")
                        .FontSize(17)
                        .SemiBold()
                        .FontColor(Colors.White);

                    col.Item().Text("Relatório Oficial do Evento e Lista de Presenças")
                        .FontSize(9.5f)
                        .FontColor("#CBD5E1");
                });

                row.AutoItem().AlignRight().AlignMiddle().Column(col =>
                {
                    col.Item().AlignRight().Text("Emitido em")
                        .FontSize(8)
                        .FontColor("#94A3B8");
                    col.Item().AlignRight().Text(geradoEmLocal.ToString("dd/MM/yyyy 'às' HH:mm", CulturaPtBr))
                        .FontSize(9)
                        .SemiBold()
                        .FontColor(Colors.White);
                });
            });
    }

    private static void ComporCardEvento(
        IContainer container,
        EventoAula evento,
        DateTime inicioLocal,
        DateTime fimLocal)
    {
        container
            .Border(1)
            .BorderColor("#E2E8F0")
            .Background("#F8FAFC")
            .CornerRadius(6)
            .Padding(12)
            .Column(col =>
            {
                col.Spacing(8);

                col.Item().Row(row =>
                {
                    row.RelativeItem().Text(evento.Titulo)
                        .FontSize(13.5f)
                        .SemiBold()
                        .FontColor("#0F172A");

                    row.AutoItem()
                        .Background(ObterCorFundoStatus(evento.Status))
                        .CornerRadius(4)
                        .PaddingVertical(3)
                        .PaddingHorizontal(8)
                        .Text(ObterNomeStatus(evento.Status))
                        .FontSize(8.5f)
                        .SemiBold()
                        .FontColor(ObterCorTextoStatus(evento.Status));
                });

                col.Item().LineHorizontal(0.8f).LineColor("#E2E8F0");

                col.Item().Table(table =>
                {
                    table.ColumnsDefinition(columns =>
                    {
                        columns.RelativeColumn();
                        columns.RelativeColumn();
                    });

                    AdicionarMetadado(table, "Apresentador / Palestrante",
                        string.IsNullOrWhiteSpace(evento.Apresentador) ? "Não informado" : evento.Apresentador);
                    AdicionarMetadado(table, "Local",
                        string.IsNullOrWhiteSpace(evento.Local) ? "Não informado" : evento.Local);
                    AdicionarMetadado(table, "Início",
                        inicioLocal.ToString("dd/MM/yyyy HH:mm", CulturaPtBr));
                    AdicionarMetadado(table, "Término",
                        fimLocal.ToString("dd/MM/yyyy HH:mm", CulturaPtBr));
                    AdicionarMetadado(table, "Tolerância de Check-in",
                        $"{evento.ToleranciaMinutosAntes} min antes / {evento.ToleranciaMinutosDepois} min depois");
                    AdicionarMetadado(table, "Capacidade Máxima",
                        $"{evento.CapacidadeMaxima} vagas");
                });

                if (!string.IsNullOrWhiteSpace(evento.Descricao))
                {
                    col.Item().PaddingTop(2).Column(desc =>
                    {
                        desc.Spacing(2);
                        desc.Item().Text("Descrição").FontSize(8).SemiBold().FontColor("#64748B");
                        desc.Item().Text(evento.Descricao).Justify().FontSize(9).LineHeight(1.35f).FontColor("#334155");
                    });
                }
            });
    }

    private static void AdicionarMetadado(TableDescriptor table, string rotulo, string valor)
    {
        table.Cell().PaddingVertical(3).PaddingRight(8).Column(c =>
        {
            c.Item().Text(rotulo).FontSize(7.8f).SemiBold().FontColor("#64748B");
            c.Item().Text(valor).FontSize(9.2f).FontColor("#0F172A");
        });
    }

    private static void ComporResumoPresencas(
        IContainer container,
        int totalInscritos,
        int capacidadeMaxima,
        int totalPresentes,
        int totalAusentes,
        double taxaPresenca,
        int totalFacial,
        int totalManual)
    {
        container.Column(col =>
        {
            col.Spacing(6);

            col.Item().Text("Resumo de Presenças")
                .FontSize(11)
                .SemiBold()
                .FontColor("#0F172A");

            col.Item().Row(row =>
            {
                row.Spacing(8);

                row.RelativeItem().Element(c => CardMetrica(c, "Inscritos", $"{totalInscritos} / {capacidadeMaxima}", "#EFF6FF", "#1D4ED8"));
                row.RelativeItem().Element(c => CardMetrica(c, "Presentes", totalPresentes.ToString(CulturaPtBr), "#ECFDF5", "#047857"));
                row.RelativeItem().Element(c => CardMetrica(c, "Ausentes", totalAusentes.ToString(CulturaPtBr), "#F1F5F9", "#475569"));
                row.RelativeItem().Element(c => CardMetrica(c, "Taxa de Presença", $"{taxaPresenca:F1}%", "#EEF2FF", "#4338CA"));
            });

            col.Item().Text($"Métodos de Check-in: Reconhecimento Facial ({totalFacial}) • Fallback Manual ({totalManual})")
                .FontSize(8.5f)
                .FontColor("#475569");
        });
    }

    private static void CardMetrica(IContainer container, string titulo, string valor, string corFundo, string corTexto)
    {
        container
            .Background(corFundo)
            .CornerRadius(6)
            .PaddingVertical(8)
            .PaddingHorizontal(10)
            .Column(c =>
            {
                c.Item().Text(titulo).FontSize(8).FontColor("#475569");
                c.Item().Text(valor).FontSize(13).SemiBold().FontColor(corTexto);
            });
    }

    private static void ComporTabelaParticipantes(IContainer container, List<Inscricao> inscritos)
    {
        container.Column(col =>
        {
            col.Spacing(6);

            col.Item().Text($"Lista de Participantes ({inscritos.Count})")
                .FontSize(11)
                .SemiBold()
                .FontColor("#0F172A");

            if (inscritos.Count == 0)
            {
                col.Item()
                    .Border(1)
                    .BorderColor("#E2E8F0")
                    .CornerRadius(6)
                    .Padding(12)
                    .Text("Nenhum participante inscrito neste evento até o momento.")
                    .FontColor("#64748B");
                return;
            }

            col.Item().Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.ConstantColumn(24);
                    columns.RelativeColumn(3.2f);
                    columns.RelativeColumn(1.8f);
                    columns.RelativeColumn(1.4f);
                    columns.RelativeColumn(1.5f);
                    columns.RelativeColumn(1.1f);
                    columns.RelativeColumn(1.6f);
                });

                table.Header(header =>
                {
                    CelulaCabecalho(header.Cell(), "#");
                    CelulaCabecalho(header.Cell(), "Participante");
                    CelulaCabecalho(header.Cell(), "Documento");
                    CelulaCabecalho(header.Cell(), "Status");
                    CelulaCabecalho(header.Cell(), "Método");
                    CelulaCabecalho(header.Cell(), "Confiança");
                    CelulaCabecalho(header.Cell(), "Check-in");
                });

                for (var i = 0; i < inscritos.Count; i++)
                {
                    var item = inscritos[i];
                    var presenca = item.RegistroPresenca;
                    var presente = presenca is not null;
                    var corLinha = i % 2 == 1 ? "#F8FAFC" : "#FFFFFF";

                    var metodoTexto = presenca?.Metodo switch
                    {
                        EnumMetodoCheckIn.ReconhecimentoFacial => "Facial",
                        EnumMetodoCheckIn.ManualFallback => "Manual",
                        _ => "-"
                    };

                    var confiancaTexto = presenca?.NivelConfianca is { } conf
                        ? $"{conf * 100:F1}%"
                        : "-";

                    var horarioTexto = presenca is not null
                        ? ConverterParaBrasilia(presenca.DataHoraCheckIn).ToString("dd/MM HH:mm:ss", CulturaPtBr)
                        : "-";

                    CelulaDado(table.Cell(), (i + 1).ToString(CulturaPtBr), corLinha, "#64748B");
                    CelulaDado(table.Cell(), item.Usuario?.NomeCompleto ?? "-", corLinha, "#0F172A", negrito: true);
                    CelulaDado(table.Cell(), item.Usuario?.Documento ?? "-", corLinha, "#334155");
                    CelulaDado(
                        table.Cell(),
                        presente ? "Presente" : "Aguardando",
                        corLinha,
                        presente ? "#15803D" : "#64748B",
                        negrito: presente);
                    CelulaDado(table.Cell(), metodoTexto, corLinha, "#334155");
                    CelulaDado(table.Cell(), confiancaTexto, corLinha, "#334155");
                    CelulaDado(table.Cell(), horarioTexto, corLinha, "#334155");
                }
            });
        });
    }

    private static void CelulaCabecalho(IContainer cell, string texto)
    {
        cell
            .Background("#1E293B")
            .PaddingVertical(6)
            .PaddingHorizontal(5)
            .Text(texto)
            .FontSize(8.2f)
            .SemiBold()
            .FontColor(Colors.White);
    }

    private static void CelulaDado(
        IContainer cell,
        string texto,
        string corFundo,
        string corTexto,
        bool negrito = false)
    {
        var text = cell
            .Background(corFundo)
            .BorderBottom(0.5f)
            .BorderColor("#E2E8F0")
            .PaddingVertical(5)
            .PaddingHorizontal(5)
            .Text(texto)
            .FontSize(8.4f)
            .FontColor(corTexto);

        if (negrito)
            text.SemiBold();
    }

    private static string ObterNomeStatus(EnumStatusEvento status) => status switch
    {
        EnumStatusEvento.Agendado => "Agendado",
        EnumStatusEvento.EmAndamento => "Em Andamento",
        EnumStatusEvento.Encerrado => "Encerrado",
        EnumStatusEvento.Cancelado => "Cancelado",
        _ => status.ToString()
    };

    private static string ObterCorFundoStatus(EnumStatusEvento status) => status switch
    {
        EnumStatusEvento.EmAndamento => "#DCFCE7",
        EnumStatusEvento.Encerrado => "#E2E8F0",
        EnumStatusEvento.Cancelado => "#FEE2E2",
        _ => "#DBEAFE"
    };

    private static string ObterCorTextoStatus(EnumStatusEvento status) => status switch
    {
        EnumStatusEvento.EmAndamento => "#166534",
        EnumStatusEvento.Encerrado => "#334155",
        EnumStatusEvento.Cancelado => "#991B1B",
        _ => "#1E40AF"
    };

    private static TimeZoneInfo ObterFusoBrasilia()
    {
        try
        {
            return TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo");
        }
        catch (TimeZoneNotFoundException)
        {
            try
            {
                return TimeZoneInfo.FindSystemTimeZoneById("E. South America Standard Time");
            }
            catch
            {
                return TimeZoneInfo.CreateCustomTimeZone("BRT", TimeSpan.FromHours(-3), "Brasília", "Brasília");
            }
        }
    }

    private static DateTime ConverterParaBrasilia(DateTime data)
    {
        var utc = data.Kind == DateTimeKind.Utc
            ? data
            : DateTime.SpecifyKind(data, DateTimeKind.Utc);
        return TimeZoneInfo.ConvertTimeFromUtc(utc, FusoBrasilia);
    }
}
