using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlharPresente.Domain.Entities;

namespace OlharPresente.Infrastructure.Persistence.Configurations;

public class InscricaoConfiguration : IEntityTypeConfiguration<Inscricao>
{
    public void Configure(EntityTypeBuilder<Inscricao> builder)
    {
        builder.ToTable("inscricoes");
        builder.HasKey(i => i.Id);
        builder.Property(i => i.Id).HasColumnName("id");

        builder.Property(i => i.EventoAulaId).HasColumnName("evento_aula_id").IsRequired();
        builder.Property(i => i.UsuarioId).HasColumnName("usuario_id").IsRequired();
        builder.Property(i => i.DataInscricao).HasColumnName("data_inscricao").IsRequired();
        builder.Property(i => i.Status).HasColumnName("status").IsRequired();

        builder.HasIndex(i => new { i.EventoAulaId, i.UsuarioId }).IsUnique();

        builder.HasOne(i => i.EventoAula)
            .WithMany(e => e.Inscricoes)
            .HasForeignKey(i => i.EventoAulaId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(i => i.Usuario)
            .WithMany()
            .HasForeignKey(i => i.UsuarioId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}