using System.Linq.Expressions;
using System.Text.Json;
using Erp.Application.Abstractions;
using Erp.Domain.Common;
using Erp.Domain.Entities.Accounting;
using Erp.Domain.Entities.Hr;
using Erp.Domain.Entities.Identity;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Entities.Procurement;
using Erp.Domain.Entities.Sales;
using Microsoft.EntityFrameworkCore;

namespace Erp.Infrastructure.Persistence;

public sealed class ErpDbContext(
    DbContextOptions<ErpDbContext> options,
    ICurrentUserService currentUserService) : DbContext(options), IApplicationDbContext
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<UserRole> UserRoles => Set<UserRole>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    public DbSet<Warehouse> Warehouses => Set<Warehouse>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<StockLevel> StockLevels => Set<StockLevel>();
    public DbSet<StockMovement> StockMovements => Set<StockMovement>();

    public DbSet<Supplier> Suppliers => Set<Supplier>();
    public DbSet<PurchaseOrder> PurchaseOrders => Set<PurchaseOrder>();
    public DbSet<PurchaseOrderLine> PurchaseOrderLines => Set<PurchaseOrderLine>();

    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<SalesOrder> SalesOrders => Set<SalesOrder>();
    public DbSet<SalesOrderLine> SalesOrderLines => Set<SalesOrderLine>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<Payment> Payments => Set<Payment>();

    public DbSet<Account> Accounts => Set<Account>();
    public DbSet<JournalEntry> JournalEntries => Set<JournalEntry>();
    public DbSet<JournalEntryLine> JournalEntryLines => Set<JournalEntryLine>();

    public DbSet<Department> Departments => Set<Department>();
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<LeaveRequest> LeaveRequests => Set<LeaveRequest>();
    public DbSet<PayrollRun> PayrollRuns => Set<PayrollRun>();
    public DbSet<Payslip> Payslips => Set<Payslip>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(ErpDbContext).Assembly);

        // Apply global soft-delete filter to all BaseEntity subclasses.
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            if (typeof(BaseEntity).IsAssignableFrom(entityType.ClrType))
            {
                var parameter = Expression.Parameter(entityType.ClrType, "e");
                var isDeletedProp = Expression.Property(parameter, nameof(BaseEntity.IsDeleted));
                var filter = Expression.Lambda(Expression.Equal(isDeletedProp, Expression.Constant(false)), parameter);
                entityType.SetQueryFilter(filter);
            }
        }
    }

    public async Task ExecuteInTransactionAsync(Func<CancellationToken, Task> action, CancellationToken cancellationToken = default)
    {
        if (Database.CurrentTransaction is not null)
        {
            await action(cancellationToken);
            return;
        }

        var strategy = Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await Database.BeginTransactionAsync(cancellationToken);
            await action(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
    }

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = DateTime.UtcNow;
        var actor = currentUserService.Email ?? "system";
        var actorId = currentUserService.UserId;

        var pendingAudits = new List<AuditLog>();

        foreach (var entry in ChangeTracker.Entries<BaseEntity>())
        {
            if (entry.State == EntityState.Added)
            {
                entry.Entity.CreatedAtUtc = now;
                entry.Entity.CreatedBy ??= actor;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAtUtc = now;
                entry.Entity.UpdatedBy = actor;
            }
            else if (entry.State == EntityState.Deleted)
            {
                // Convert hard delete on BaseEntity into soft delete.
                entry.State = EntityState.Modified;
                entry.Entity.IsDeleted = true;
                entry.Entity.DeletedAtUtc = now;
                entry.Entity.UpdatedAtUtc = now;
                entry.Entity.UpdatedBy = actor;
            }

            if (entry.State is EntityState.Added or EntityState.Modified)
            {
                var changedProps = entry.Properties
                    .Where(p => p.IsModified || entry.State == EntityState.Added)
                    .Where(p => !p.Metadata.Name.Contains("Password", StringComparison.OrdinalIgnoreCase) &&
                                !p.Metadata.Name.Contains("RefreshToken", StringComparison.OrdinalIgnoreCase))
                    .ToDictionary(
                        p => p.Metadata.Name,
                        p => p.CurrentValue?.ToString());

                pendingAudits.Add(new AuditLog
                {
                    UserId = actorId,
                    UserEmail = actor,
                    Action = entry.State == EntityState.Added ? "Created" : (entry.Entity.IsDeleted ? "Deleted" : "Updated"),
                    EntityName = entry.Entity.GetType().Name,
                    EntityId = entry.Entity.Id.ToString(),
                    ChangesJson = JsonSerializer.Serialize(changedProps),
                    TimestampUtc = now
                });
            }
        }

        if (pendingAudits.Count > 0)
        {
            AuditLogs.AddRange(pendingAudits);
        }

        return await base.SaveChangesAsync(cancellationToken);
    }
}

