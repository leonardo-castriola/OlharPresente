using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using OlharPresente.Domain.Entities;

namespace OlharPresente.Infrastructure.Persistence.Configurations;

public class AuditoriaAlteracaoPerfilConfiguration : IEntityTypeConfiguration<AuditoriaAlteracaoPerfil>
{
    public void Configure(EntityTypeBuilder<AuditoriaAlteracaoPerfil> builder)
    {
        builder.ToTable("auditoria_alteracao_perfil");
        builder.HasKey(a => a.Id);
        builder.Property(a => a.Id).HasColumnName("id");

        builder.Property(a => a.OperadorId).HasColumnName("operador_id").IsRequired();
        builder.Property(a => a.UsuarioAlvoId).HasColumnName("usuario_alvo_id").IsRequired();
        builder.Property(a => a.PerfilAnterior).HasColumnName("perfil_anterior").IsRequired();
        builder.Property(a => a.NovoPerfil).HasColumnName("novo_perfil").IsRequired();
        builder.Property(a => a.OcorridoEmUtc).HasColumnName("ocorrido_em_utc").IsRequired();

        builder.HasIndex(a => new { a.UsuarioAlvoId, a.OcorridoEmUtc });
        builder.HasIndex(a => a.OperadorId);
    }
}
