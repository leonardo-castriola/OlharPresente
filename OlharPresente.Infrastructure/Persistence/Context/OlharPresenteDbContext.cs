using Microsoft.EntityFrameworkCore;
using Npgsql;
using OlharPresente.Domain.Entities;
using OlharPresente.Domain.Exceptions;
using OlharPresente.Domain.Interfaces;

namespace OlharPresente.Infrastructure.Persistence.Context;

public class OlharPresenteDbContext(DbContextOptions<OlharPresenteDbContext> options)
    : DbContext(options), IUnitOfWork
{
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<BiometriaFacial> BiometriasFaciais => Set<BiometriaFacial>();
    public DbSet<AuditoriaConsentimentoBiometrico> AuditoriasConsentimentoBiometrico => Set<AuditoriaConsentimentoBiometrico>();
    public DbSet<AuditoriaAlteracaoPerfil> AuditoriasAlteracaoPerfil => Set<AuditoriaAlteracaoPerfil>();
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
    {
        try
        {
            return await SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException pgEx &&
                                           pgEx.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            // Destaca entradas em conflito para evitar que fiquem presas no ChangeTracker após erro de unicidade
            foreach (var entry in ex.Entries)
            {
                entry.State = EntityState.Detached;
            }

            throw new ConflitoUnicidadeException(
                "Já existe um registro conflitante com a mesma chave única.",
                pgEx.ConstraintName,
                ex);
        }
    }

    public async Task<T> ExecutarEmTransacaoAsync<T>(
        Func<CancellationToken, Task<T>> operacao,
        CancellationToken cancellationToken = default)
    {
        if (Database.CurrentTransaction is not null)
            return await operacao(cancellationToken);

        await using var transacao = await Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var resultado = await operacao(cancellationToken);
            await transacao.CommitAsync(cancellationToken);
            return resultado;
        }
        catch
        {
            await transacao.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
