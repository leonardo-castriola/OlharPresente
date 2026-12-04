using Microsoft.EntityFrameworkCore;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Infrastructure.Persistence.Context;

public class OlharPresenteDbContext(DbContextOptions<OlharPresenteDbContext> options)
    : DbContext(options), IUnitOfWork
{
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<BiometriaFacial> BiometriasFaciais => Set<BiometriaFacial>();
    public DbSet<EventoAula> EventosAulas => Set<EventoAula>();
    public DbSet<Inscricao> Inscricoes => Set<Inscricao>();
    public DbSet<RegistroPresenca> RegistrosPresenca => Set<RegistroPresenca>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresExtension("vector");
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(OlharPresenteDbContext).Assembly);
        base.OnModelCreating(modelBuilder);
    }

    public async Task<int> SalvarAlteracoesAsync(CancellationToken cancellationToken = default)
        => await SaveChangesAsync(cancellationToken);
}