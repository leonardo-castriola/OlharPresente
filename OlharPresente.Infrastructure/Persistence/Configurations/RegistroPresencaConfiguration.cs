using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlharPresente.Domain.Entities;

namespace OlharPresente.Infrastructure.Persistence.Configurations;

public class RegistroPresencaConfiguration : IEntityTypeConfiguration<RegistroPresenca>
{
    public void Configure(EntityTypeBuilder<RegistroPresenca> builder)
    {
        builder.ToTable("registros_presenca");
        builder.HasKey(r => r.Id);
        builder.Property(r => r.Id).HasColumnName("id");

        builder.Property(r => r.InscricaoId).HasColumnName("inscricao_id").IsRequired();
        builder.Property(r => r.DataHoraCheckIn).HasColumnName("data_hora_checkin").IsRequired();
        builder.Property(r => r.Metodo).HasColumnName("metodo").IsRequired();
        builder.Property(r => r.NivelConfianca).HasColumnName("nivel_confianca").HasPrecision(5, 4);
        builder.Property(r => r.OperadorFallbackId).HasColumnName("operador_fallback_id");

        // Garante idempotência no nível do banco de dados
        builder.HasIndex(r => r.InscricaoId).IsUnique();

        builder.HasOne(r => r.Inscricao)
            .WithOne(i => i.RegistroPresenca)
            .HasForeignKey<RegistroPresenca>(r => r.InscricaoId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}