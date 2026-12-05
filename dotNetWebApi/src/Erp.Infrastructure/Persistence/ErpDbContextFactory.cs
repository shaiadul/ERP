using Erp.Application.Abstractions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace Erp.Infrastructure.Persistence;

public sealed class ErpDbContextFactory : IDesignTimeDbContextFactory<ErpDbContext>
{
    public ErpDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<ErpDbContext>();
        optionsBuilder.UseNpgsql(
            "Host=localhost;Port=5432;Database=erp_db;Username=erp_user;Password=erp_dev_password",
            npgsql => npgsql.MigrationsAssembly(typeof(ErpDbContext).Assembly.FullName));

        return new ErpDbContext(optionsBuilder.Options, new DesignTimeCurrentUserService());
    }

    private sealed class DesignTimeCurrentUserService : ICurrentUserService
    {
        public string? UserId => null;
        public string? Email => "ef-design-time";
        public IReadOnlyCollection<string> Roles => [];
        public bool IsAuthenticated => false;
    }
}

