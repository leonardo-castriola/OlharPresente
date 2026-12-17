using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlharPresente.Domain.Entities;

namespace OlharPresente.Infrastructure.Persistence.Configurations;

public class EventoAulaConfiguration : IEntityTypeConfiguration<EventoAula>
{
    public void Configure(EntityTypeBuilder<EventoAula> builder)
    {
        builder.ToTable("eventos_aulas");
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).HasColumnName("id");

        builder.Property(e => e.OrganizadorId).HasColumnName("organizador_id").IsRequired();
        builder.Property(e => e.Titulo).HasColumnName("titulo").HasMaxLength(150).IsRequired();
        builder.Property(e => e.Descricao).HasColumnName("descricao").HasMaxLength(1000);
        builder.Property(e => e.Local).HasColumnName("local").HasMaxLength(150);
        builder.Property(e => e.Apresentador).HasColumnName("apresentador").HasMaxLength(150).HasDefaultValue(string.Empty).IsRequired();
        builder.Property(e => e.DataHoraInicio).HasColumnName("data_hora_inicio").IsRequired();
        builder.Property(e => e.DataHoraFim).HasColumnName("data_hora_fim").IsRequired();
        builder.Property(e => e.ToleranciaMinutosAntes).HasColumnName("tolerancia_antes").IsRequired();
        builder.Property(e => e.ToleranciaMinutosDepois).HasColumnName("tolerancia_depois").IsRequired();
        builder.Property(e => e.CapacidadeMaxima).HasColumnName("capacidade_maxima").IsRequired();
        builder.Property(e => e.Status).HasColumnName("status").IsRequired();
        builder.Property(e => e.DataHoraLimiteReabertura).HasColumnName("data_hora_limite_reabertura");
        builder.Property(e => e.TotemImagemBase64).HasColumnName("totem_imagem_base64").HasColumnType("text");
        builder.Property(e => e.TotemAjusteImagem).HasColumnName("totem_ajuste_imagem").HasMaxLength(20).HasDefaultValue(EventoAula.TotemAjusteImagemPadrao).IsRequired();
        builder.Property(e => e.TotemCorFundo).HasColumnName("totem_cor_fundo").HasMaxLength(20).HasDefaultValue(EventoAula.TotemCorFundoPadrao).IsRequired();
        builder.Property(e => e.TotemModoOperacao).HasColumnName("totem_modo_operacao").HasMaxLength(30).HasDefaultValue(EventoAula.TotemModoOperacaoPadrao).IsRequired();
        builder.Property(e => e.TotemCooldownSegundos).HasColumnName("totem_cooldown_segundos").HasDefaultValue(EventoAula.TotemCooldownSegundosPadrao).IsRequired();

        builder.HasIndex(e => new { e.Status, e.DataHoraInicio });
    }
}