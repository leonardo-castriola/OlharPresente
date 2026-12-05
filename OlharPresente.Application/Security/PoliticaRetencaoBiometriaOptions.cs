using OlharPresente.Domain.Entities;

namespace OlharPresente.Application.Security;

public sealed class PoliticaRetencaoBiometriaOptions
{
    public const string Secao = "BiometriaGovernanca";

    public int DiasRetencao { get; set; } = BiometriaFacial.DiasRetencaoPadrao;
    public string VersaoTermoAtual { get; set; } = BiometriaFacial.VersaoTermoPadrao;
    public string FinalidadePadrao { get; set; } = BiometriaFacial.FinalidadePadrao;
    public int IntervaloLimpezaMinutos { get; set; } = 60;
}
