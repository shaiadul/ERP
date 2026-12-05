using Erp.Domain.Common;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Enums;

namespace Erp.Domain.Entities.Sales;

public sealed class Customer : BaseEntity
{
    public required string Code { get; set; }
    public required string Name { get; set; }
    public required string Email { get; set; }
    public string? Phone { get; set; }
    public string? BillingAddress { get; set; }
    public decimal CreditLimit { get; set; } = 50_000m;
    public bool IsActive { get; set; } = true;

    public ICollection<SalesOrder> SalesOrders { get; set; } = [];
    public ICollection<Invoice> Invoices { get; set; } = [];
}

public sealed class SalesOrder : BaseEntity
{
    public required string OrderNumber { get; set; }
    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;

    public Guid WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = null!;

    public SalesOrderStatus Status { get; set; } = SalesOrderStatus.Draft;
    public DateTime OrderDateUtc { get; set; } = DateTime.UtcNow;
    public decimal TotalAmount { get; set; }
    public string? Notes { get; set; }

    public ICollection<SalesOrderLine> Lines { get; set; } = [];
    public Invoice? Invoice { get; set; }

    public void RecalculateTotal()
    {
        TotalAmount = Lines.Sum(l => l.LineTotal);
    }
}

public sealed class SalesOrderLine : BaseEntity
{
    public Guid SalesOrderId { get; set; }
    public SalesOrder SalesOrder { get; set; } = null!;

    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public decimal Quantity { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal LineTotal => Quantity * UnitPrice;
}

public sealed class Invoice : BaseEntity
{
    public required string InvoiceNumber { get; set; }
    public Guid SalesOrderId { get; set; }
    public SalesOrder SalesOrder { get; set; } = null!;

    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;

    public InvoiceStatus Status { get; set; } = InvoiceStatus.Issued;
    public DateTime IssueDateUtc { get; set; } = DateTime.UtcNow;
    public DateTime DueDateUtc { get; set; } = DateTime.UtcNow.AddDays(30);
    public decimal SubTotal { get; set; }
    public decimal TaxAmount { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal BalanceDue => TotalAmount - AmountPaid;

    public ICollection<Payment> Payments { get; set; } = [];

    public void ApplyPayment(decimal amount)
    {
        if (Status == InvoiceStatus.Void)
        {
            throw new BusinessRuleException("Cannot apply payment to a voided invoice.");
        }

        if (amount <= 0)
        {
            throw new BusinessRuleException("Payment amount must be greater than zero.");
        }

        if (amount > BalanceDue)
        {
            throw new BusinessRuleException($"Payment amount ({amount}) exceeds remaining balance ({BalanceDue}).");
        }

        AmountPaid += amount;
        Status = BalanceDue == 0 ? InvoiceStatus.Paid : InvoiceStatus.PartiallyPaid;
    }
}

public sealed class Payment : BaseEntity
{
    public Guid InvoiceId { get; set; }
    public Invoice Invoice { get; set; } = null!;

    public decimal Amount { get; set; }
    public DateTime PaymentDateUtc { get; set; } = DateTime.UtcNow;
    public PaymentMethod Method { get; set; } = PaymentMethod.BankTransfer;
    public string? Reference { get; set; }
}

