using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Npgsql;

namespace OlharPresente.Infrastructure.Persistence.Context;

public class OlharPresenteDbContextFactory : IDesignTimeDbContextFactory<OlharPresenteDbContext>
{
    public OlharPresenteDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
            ?? "Host=localhost;Port=5432;Database=olhar_presente_db;Username=olhar_admin;Password=olhar_senha_segura";

        var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
        dataSourceBuilder.UseVector();
        var dataSource = dataSourceBuilder.Build();

        var optionsBuilder = new DbContextOptionsBuilder<OlharPresenteDbContext>();
        optionsBuilder.UseNpgsql(dataSource, npgsql => npgsql.UseVector());

        return new OlharPresenteDbContext(optionsBuilder.Options);
    }
}
