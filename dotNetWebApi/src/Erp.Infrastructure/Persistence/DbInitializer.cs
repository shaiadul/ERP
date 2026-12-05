using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Domain.Common;
using Erp.Domain.Entities.Accounting;
using Erp.Domain.Entities.Identity;
using Erp.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Erp.Infrastructure.Persistence;

public static class DbInitializer
{
    public static async Task InitializeDatabaseAsync(this IServiceProvider services, bool applyMigrations = true)
    {
        using var scope = services.CreateScope();
        var sp = scope.ServiceProvider;
        var db = sp.GetRequiredService<ErpDbContext>();
        var logger = sp.GetRequiredService<ILoggerFactory>().CreateLogger("DbInitializer");
        var configuration = sp.GetRequiredService<IConfiguration>();
        var passwordHasher = sp.GetRequiredService<IPasswordHasher>();

        if (applyMigrations && db.Database.IsRelational())
        {
            var pending = await db.Database.GetPendingMigrationsAsync();
            if (pending.Any())
            {
                logger.LogInformation("Applying {Count} pending database migrations...", pending.Count());
                await db.Database.MigrateAsync();
            }
            else if (!await db.Database.CanConnectAsync())
            {
                await db.Database.EnsureCreatedAsync();
            }
        }
        else
        {
            await db.Database.EnsureCreatedAsync();
        }

        await SeedRolesAsync(db);
        await SeedChartOfAccountsAsync(db);
        await SeedAdminUserAsync(db, configuration, passwordHasher, logger);
    }

    private static async Task SeedRolesAsync(ErpDbContext db)
    {
        var existingRoles = await db.Roles.Select(r => r.Name).ToListAsync();
        var missingRoles = Roles.All.Where(r => !existingRoles.Contains(r)).ToList();

        if (missingRoles.Count == 0)
        {
            return;
        }

        foreach (var roleName in missingRoles)
        {
            db.Roles.Add(new Role
            {
                Name = roleName,
                Description = $"{roleName} ERP role"
            });
        }

        await db.SaveChangesAsync();
    }

    private static async Task SeedChartOfAccountsAsync(ErpDbContext db)
    {
        var defaultAccounts = new (string Code, string Name, AccountType Type)[]
        {
            (SystemAccountCodes.Cash, "Cash & Bank", AccountType.Asset),
            (SystemAccountCodes.AccountsReceivable, "Accounts Receivable", AccountType.Asset),
            (SystemAccountCodes.InventoryAsset, "Inventory Asset", AccountType.Asset),
            (SystemAccountCodes.AccountsPayable, "Accounts Payable", AccountType.Liability),
            (SystemAccountCodes.TaxPayable, "Tax Payable", AccountType.Liability),
            (SystemAccountCodes.PayrollPayable, "Payroll Payable", AccountType.Liability),
            (SystemAccountCodes.OwnersEquity, "Owner's Equity", AccountType.Equity),
            (SystemAccountCodes.SalesRevenue, "Sales Revenue", AccountType.Revenue),
            (SystemAccountCodes.CostOfGoodsSold, "Cost of Goods Sold", AccountType.Expense),
            (SystemAccountCodes.SalariesExpense, "Salaries & Wages Expense", AccountType.Expense)
        };

        var existingCodes = await db.Accounts.Select(a => a.Code).ToListAsync();
        var added = false;

        foreach (var (code, name, type) in defaultAccounts)
        {
            if (existingCodes.Contains(code))
            {
                continue;
            }

            db.Accounts.Add(new Account
            {
                Code = code,
                Name = name,
                Type = type,
                IsActive = true,
                IsSystemAccount = true,
                Description = "System default chart of accounts entry"
            });
            added = true;
        }

        if (added)
        {
            await db.SaveChangesAsync();
        }
    }

    private static async Task SeedAdminUserAsync(
        ErpDbContext db,
        IConfiguration configuration,
        IPasswordHasher passwordHasher,
        ILogger logger)
    {
        var adminEmail = configuration["Seed:AdminEmail"]?.Trim().ToLowerInvariant();
        var adminPassword = configuration["Seed:AdminPassword"];

        if (string.IsNullOrWhiteSpace(adminEmail) || string.IsNullOrWhiteSpace(adminPassword))
        {
            return;
        }

        if (await db.Users.AnyAsync(u => u.Email == adminEmail))
        {
            return;
        }

        var adminRole = await db.Roles.FirstAsync(r => r.Name == Roles.Admin);
        var admin = new User
        {
            Email = adminEmail,
            FullName = "System Administrator",
            PasswordHash = passwordHasher.Hash(adminPassword),
            IsActive = true
        };

        admin.UserRoles.Add(new UserRole { User = admin, Role = adminRole });
        db.Users.Add(admin);
        await db.SaveChangesAsync();

        logger.LogInformation("Seeded initial ERP Admin account: {AdminEmail}", adminEmail);
    }
}

