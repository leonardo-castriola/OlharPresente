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

        builder.HasIndex(e => new { e.Status, e.DataHoraInicio });
    }
}