using Erp.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Erp.IntegrationTests;

public sealed class ErpWebApplicationFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly SqliteConnection _connection = new("DataSource=:memory:");

    public async Task InitializeAsync()
    {
        await _connection.OpenAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=unused",
                ["Jwt:Issuer"] = "dotNetWebApi.Erp",
                ["Jwt:Audience"] = "dotNetWebApi.Erp.Clients",
                ["Jwt:SecretKey"] = "integration-test-super-secret-erp-signing-key-32bytes",
                ["Database:ApplyMigrationsOnStartup"] = "false",
                ["OpenApi:Enabled"] = "false",
                ["Seed:AdminEmail"] = "admin@erp.local",
                ["Seed:AdminPassword"] = "Admin@12345!"
            });
        });

        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<ErpDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<ErpDbContext>>();
            services.RemoveAll<ErpDbContext>();

            services.AddDbContext<ErpDbContext>(options =>
                options.UseSqlite(_connection));
        });
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await _connection.DisposeAsync();
    }
}

