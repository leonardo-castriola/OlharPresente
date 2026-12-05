using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlharPresente.Domain.Entities;

namespace OlharPresente.Infrastructure.Persistence.Configurations;

public class AuditoriaConsentimentoBiometricoConfiguration : IEntityTypeConfiguration<AuditoriaConsentimentoBiometrico>
{
    public void Configure(EntityTypeBuilder<AuditoriaConsentimentoBiometrico> builder)
    {
        builder.ToTable("auditoria_consentimento_biometrico");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("id");

        builder.Property(a => a.UsuarioId).HasColumnName("usuario_id").IsRequired();
        builder.Property(a => a.Acao).HasColumnName("acao").IsRequired();
        builder.Property(a => a.VersaoTermo)
            .HasColumnName("versao_termo")
            .HasMaxLength(BiometriaFacial.TamanhoMaximoVersaoTermo)
            .IsRequired();
        builder.Property(a => a.Finalidade)
            .HasColumnName("finalidade")
            .HasMaxLength(BiometriaFacial.TamanhoMaximoFinalidade)
            .IsRequired();
        builder.Property(a => a.OcorridoEmUtc).HasColumnName("ocorrido_em_utc").IsRequired();
        builder.Property(a => a.Observacao)
            .HasColumnName("observacao")
            .HasMaxLength(AuditoriaConsentimentoBiometrico.TamanhoMaximoObservacao);

        builder.HasIndex(a => new { a.UsuarioId, a.OcorridoEmUtc });
    }
}
