using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using OlharPresente.Domain.Entities;
using Pgvector;

namespace OlharPresente.Infrastructure.Persistence.Configurations;

public class BiometriaFacialConfiguration : IEntityTypeConfiguration<BiometriaFacial>
{
    public void Configure(EntityTypeBuilder<BiometriaFacial> builder)
    {
        builder.ToTable("biometrias_faciais");
        builder.HasKey(b => b.Id);
        builder.Property(b => b.Id).HasColumnName("id");

        var conversorVetor = new ValueConverter<float[], Vector>(
            array => new Vector(array),
            vetor => vetor.ToArray());

        builder.Property(b => b.UsuarioId).HasColumnName("usuario_id").IsRequired();
        builder.Property(b => b.VetorFacial)
            .HasColumnName("vetor_facial")
            .HasColumnType("vector(512)")
            .HasConversion(conversorVetor)
            .IsRequired();

        builder.Property(b => b.ConsentimentoLgpdAceito).HasColumnName("consentimento_lgpd").IsRequired();
        builder.Property(b => b.DataConsentimento).HasColumnName("data_consentimento").IsRequired();
        builder.Property(b => b.VersaoTermoConsentimento)
            .HasColumnName("versao_termo_consentimento")
            .HasMaxLength(BiometriaFacial.TamanhoMaximoVersaoTermo)
            .IsRequired();
        builder.Property(b => b.FinalidadeTratamento)
            .HasColumnName("finalidade_tratamento")
            .HasMaxLength(BiometriaFacial.TamanhoMaximoFinalidade)
            .IsRequired();
        builder.Property(b => b.DataExpiracaoRetencao)
            .HasColumnName("data_expiracao_retencao")
            .IsRequired();
        builder.Property(b => b.AtualizadoEm).HasColumnName("atualizado_em").IsRequired();

        builder.HasIndex(b => b.UsuarioId).IsUnique();
        builder.HasIndex(b => b.DataExpiracaoRetencao);
        builder.HasIndex(b => b.VetorFacial)
            .HasMethod("hnsw")
            .HasOperators("vector_cosine_ops");

        builder.HasOne(b => b.Usuario)
            .WithOne(u => u.Biometria)
            .HasForeignKey<BiometriaFacial>(b => b.UsuarioId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}