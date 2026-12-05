using Erp.Domain.Entities.Accounting;
using Erp.Domain.Entities.Hr;
using Erp.Domain.Entities.Identity;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Entities.Procurement;
using Erp.Domain.Entities.Sales;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Erp.Infrastructure.Persistence.Configurations;

public sealed class IdentityConfigurations :
    IEntityTypeConfiguration<User>,
    IEntityTypeConfiguration<Role>,
    IEntityTypeConfiguration<UserRole>,
    IEntityTypeConfiguration<AuditLog>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.HasIndex(u => u.Email).IsUnique();
        builder.Property(u => u.Email).HasMaxLength(256).IsRequired();
        builder.Property(u => u.FullName).HasMaxLength(200).IsRequired();
        builder.Property(u => u.PasswordHash).HasMaxLength(256).IsRequired();
        builder.Property(u => u.RefreshTokenHash).HasMaxLength(256);
    }

    public void Configure(EntityTypeBuilder<Role> builder)
    {
        builder.HasIndex(r => r.Name).IsUnique();
        builder.Property(r => r.Name).HasMaxLength(64).IsRequired();
        builder.Property(r => r.Description).HasMaxLength(256);
    }

    public void Configure(EntityTypeBuilder<UserRole> builder)
    {
        builder.HasKey(ur => new { ur.UserId, ur.RoleId });
        builder.HasQueryFilter(ur => !ur.User.IsDeleted && !ur.Role.IsDeleted);
        builder.HasOne(ur => ur.User).WithMany(u => u.UserRoles).HasForeignKey(ur => ur.UserId);
        builder.HasOne(ur => ur.Role).WithMany(r => r.UserRoles).HasForeignKey(ur => ur.RoleId);
    }

    public void Configure(EntityTypeBuilder<AuditLog> builder)
    {
        builder.HasIndex(a => a.TimestampUtc);
        builder.HasIndex(a => new { a.EntityName, a.EntityId });
        builder.Property(a => a.Action).HasMaxLength(32).IsRequired();
        builder.Property(a => a.EntityName).HasMaxLength(128).IsRequired();
        builder.Property(a => a.EntityId).HasMaxLength(64).IsRequired();
    }
}

public sealed class InventoryConfigurations :
    IEntityTypeConfiguration<Warehouse>,
    IEntityTypeConfiguration<Product>,
    IEntityTypeConfiguration<StockLevel>,
    IEntityTypeConfiguration<StockMovement>
{
    public void Configure(EntityTypeBuilder<Warehouse> builder)
    {
        builder.HasIndex(w => w.Code).IsUnique();
        builder.Property(w => w.Code).HasMaxLength(30).IsRequired();
        builder.Property(w => w.Name).HasMaxLength(150).IsRequired();
        builder.Property(w => w.Location).HasMaxLength(250);
    }

    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.HasIndex(p => p.Sku).IsUnique();
        builder.Property(p => p.Sku).HasMaxLength(50).IsRequired();
        builder.Property(p => p.Name).HasMaxLength(200).IsRequired();
        builder.Property(p => p.Category).HasMaxLength(100).IsRequired();
        builder.Property(p => p.UnitOfMeasure).HasMaxLength(20).IsRequired();
        builder.Property(p => p.UnitCost).HasPrecision(18, 2);
        builder.Property(p => p.UnitPrice).HasPrecision(18, 2);
        builder.Property(p => p.ReorderLevel).HasPrecision(18, 4);
    }

    public void Configure(EntityTypeBuilder<StockLevel> builder)
    {
        builder.HasIndex(s => new { s.ProductId, s.WarehouseId }).IsUnique();
        builder.Property(s => s.QuantityOnHand).HasPrecision(18, 4);
        builder.Property(s => s.QuantityReserved).HasPrecision(18, 4);
        builder.Ignore(s => s.AvailableQuantity);

        builder.HasOne(s => s.Product).WithMany(p => p.StockLevels).HasForeignKey(s => s.ProductId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(s => s.Warehouse).WithMany(w => w.StockLevels).HasForeignKey(s => s.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<StockMovement> builder)
    {
        builder.HasIndex(m => new { m.ProductId, m.OccurredAtUtc });
        builder.Property(m => m.Quantity).HasPrecision(18, 4);
        builder.Property(m => m.ReferenceType).HasMaxLength(50);
        builder.HasOne(m => m.Product).WithMany().HasForeignKey(m => m.ProductId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(m => m.Warehouse).WithMany().HasForeignKey(m => m.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class ProcurementConfigurations :
    IEntityTypeConfiguration<Supplier>,
    IEntityTypeConfiguration<PurchaseOrder>,
    IEntityTypeConfiguration<PurchaseOrderLine>
{
    public void Configure(EntityTypeBuilder<Supplier> builder)
    {
        builder.HasIndex(s => s.Code).IsUnique();
        builder.Property(s => s.Code).HasMaxLength(30).IsRequired();
        builder.Property(s => s.Name).HasMaxLength(200).IsRequired();
        builder.Property(s => s.Email).HasMaxLength(256).IsRequired();
    }

    public void Configure(EntityTypeBuilder<PurchaseOrder> builder)
    {
        builder.HasIndex(p => p.OrderNumber).IsUnique();
        builder.Property(p => p.OrderNumber).HasMaxLength(50).IsRequired();
        builder.Property(p => p.TotalAmount).HasPrecision(18, 2);
        builder.HasOne(p => p.Supplier).WithMany(s => s.PurchaseOrders).HasForeignKey(p => p.SupplierId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(p => p.Warehouse).WithMany().HasForeignKey(p => p.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<PurchaseOrderLine> builder)
    {
        builder.Property(l => l.QuantityOrdered).HasPrecision(18, 4);
        builder.Property(l => l.QuantityReceived).HasPrecision(18, 4);
        builder.Property(l => l.UnitCost).HasPrecision(18, 2);
        builder.Ignore(l => l.LineTotal);
        builder.Ignore(l => l.RemainingQuantity);
        builder.HasOne(l => l.PurchaseOrder).WithMany(p => p.Lines).HasForeignKey(l => l.PurchaseOrderId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(l => l.Product).WithMany().HasForeignKey(l => l.ProductId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class SalesConfigurations :
    IEntityTypeConfiguration<Customer>,
    IEntityTypeConfiguration<SalesOrder>,
    IEntityTypeConfiguration<SalesOrderLine>,
    IEntityTypeConfiguration<Invoice>,
    IEntityTypeConfiguration<Payment>
{
    public void Configure(EntityTypeBuilder<Customer> builder)
    {
        builder.HasIndex(c => c.Code).IsUnique();
        builder.Property(c => c.Code).HasMaxLength(30).IsRequired();
        builder.Property(c => c.Name).HasMaxLength(200).IsRequired();
        builder.Property(c => c.Email).HasMaxLength(256).IsRequired();
        builder.Property(c => c.CreditLimit).HasPrecision(18, 2);
    }

    public void Configure(EntityTypeBuilder<SalesOrder> builder)
    {
        builder.HasIndex(s => s.OrderNumber).IsUnique();
        builder.Property(s => s.OrderNumber).HasMaxLength(50).IsRequired();
        builder.Property(s => s.TotalAmount).HasPrecision(18, 2);
        builder.HasOne(s => s.Customer).WithMany(c => c.SalesOrders).HasForeignKey(s => s.CustomerId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(s => s.Warehouse).WithMany().HasForeignKey(s => s.WarehouseId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<SalesOrderLine> builder)
    {
        builder.Property(l => l.Quantity).HasPrecision(18, 4);
        builder.Property(l => l.UnitPrice).HasPrecision(18, 2);
        builder.Ignore(l => l.LineTotal);
        builder.HasOne(l => l.SalesOrder).WithMany(s => s.Lines).HasForeignKey(l => l.SalesOrderId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(l => l.Product).WithMany().HasForeignKey(l => l.ProductId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<Invoice> builder)
    {
        builder.HasIndex(i => i.InvoiceNumber).IsUnique();
        builder.HasIndex(i => i.SalesOrderId).IsUnique();
        builder.Property(i => i.InvoiceNumber).HasMaxLength(50).IsRequired();
        builder.Property(i => i.SubTotal).HasPrecision(18, 2);
        builder.Property(i => i.TaxAmount).HasPrecision(18, 2);
        builder.Property(i => i.TotalAmount).HasPrecision(18, 2);
        builder.Property(i => i.AmountPaid).HasPrecision(18, 2);
        builder.Ignore(i => i.BalanceDue);

        builder.HasOne(i => i.SalesOrder).WithOne(s => s.Invoice).HasForeignKey<Invoice>(i => i.SalesOrderId).OnDelete(DeleteBehavior.Restrict);
        builder.HasOne(i => i.Customer).WithMany(c => c.Invoices).HasForeignKey(i => i.CustomerId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<Payment> builder)
    {
        builder.Property(p => p.Amount).HasPrecision(18, 2);
        builder.Property(p => p.Reference).HasMaxLength(100);
        builder.HasOne(p => p.Invoice).WithMany(i => i.Payments).HasForeignKey(p => p.InvoiceId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class AccountingConfigurations :
    IEntityTypeConfiguration<Account>,
    IEntityTypeConfiguration<JournalEntry>,
    IEntityTypeConfiguration<JournalEntryLine>
{
    public void Configure(EntityTypeBuilder<Account> builder)
    {
        builder.HasIndex(a => a.Code).IsUnique();
        builder.Property(a => a.Code).HasMaxLength(20).IsRequired();
        builder.Property(a => a.Name).HasMaxLength(150).IsRequired();
    }

    public void Configure(EntityTypeBuilder<JournalEntry> builder)
    {
        builder.HasIndex(j => j.EntryNumber).IsUnique();
        builder.Property(j => j.EntryNumber).HasMaxLength(50).IsRequired();
        builder.Property(j => j.Description).HasMaxLength(300).IsRequired();
        builder.Property(j => j.Reference).HasMaxLength(100);
    }

    public void Configure(EntityTypeBuilder<JournalEntryLine> builder)
    {
        builder.Property(l => l.Debit).HasPrecision(18, 2);
        builder.Property(l => l.Credit).HasPrecision(18, 2);
        builder.HasOne(l => l.JournalEntry).WithMany(j => j.Lines).HasForeignKey(l => l.JournalEntryId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(l => l.Account).WithMany(a => a.JournalLines).HasForeignKey(l => l.AccountId).OnDelete(DeleteBehavior.Restrict);
    }
}

public sealed class HrConfigurations :
    IEntityTypeConfiguration<Department>,
    IEntityTypeConfiguration<Employee>,
    IEntityTypeConfiguration<LeaveRequest>,
    IEntityTypeConfiguration<PayrollRun>,
    IEntityTypeConfiguration<Payslip>
{
    public void Configure(EntityTypeBuilder<Department> builder)
    {
        builder.HasIndex(d => d.Code).IsUnique();
        builder.Property(d => d.Code).HasMaxLength(20).IsRequired();
        builder.Property(d => d.Name).HasMaxLength(150).IsRequired();
    }

    public void Configure(EntityTypeBuilder<Employee> builder)
    {
        builder.HasIndex(e => e.EmployeeNumber).IsUnique();
        builder.HasIndex(e => e.Email).IsUnique();
        builder.Property(e => e.EmployeeNumber).HasMaxLength(30).IsRequired();
        builder.Property(e => e.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(e => e.LastName).HasMaxLength(100).IsRequired();
        builder.Property(e => e.Email).HasMaxLength(256).IsRequired();
        builder.Property(e => e.JobTitle).HasMaxLength(150).IsRequired();
        builder.Property(e => e.BaseSalary).HasPrecision(18, 2);
        builder.HasOne(e => e.Department).WithMany(d => d.Employees).HasForeignKey(e => e.DepartmentId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<LeaveRequest> builder)
    {
        builder.Property(l => l.Reason).HasMaxLength(500);
        builder.HasOne(l => l.Employee).WithMany(e => e.LeaveRequests).HasForeignKey(l => l.EmployeeId).OnDelete(DeleteBehavior.Restrict);
    }

    public void Configure(EntityTypeBuilder<PayrollRun> builder)
    {
        builder.HasIndex(p => new { p.PeriodYear, p.PeriodMonth }).IsUnique();
        builder.Property(p => p.TotalGross).HasPrecision(18, 2);
        builder.Property(p => p.TotalDeductions).HasPrecision(18, 2);
        builder.Property(p => p.TotalNet).HasPrecision(18, 2);
    }

    public void Configure(EntityTypeBuilder<Payslip> builder)
    {
        builder.Property(p => p.BaseSalary).HasPrecision(18, 2);
        builder.Property(p => p.Bonus).HasPrecision(18, 2);
        builder.Property(p => p.Deductions).HasPrecision(18, 2);
        builder.Property(p => p.NetPay).HasPrecision(18, 2);
        builder.HasOne(p => p.PayrollRun).WithMany(r => r.Payslips).HasForeignKey(p => p.PayrollRunId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(p => p.Employee).WithMany(e => e.Payslips).HasForeignKey(p => p.EmployeeId).OnDelete(DeleteBehavior.Restrict);
    }
}

