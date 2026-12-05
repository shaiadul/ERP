using Erp.Domain.Common;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Enums;

namespace Erp.Domain.Entities.Procurement;

public sealed class Supplier : BaseEntity
{
    public required string Code { get; set; }
    public required string Name { get; set; }
    public required string Email { get; set; }
    public string? Phone { get; set; }
    public string? Address { get; set; }
    public int PaymentTermsDays { get; set; } = 30;
    public bool IsActive { get; set; } = true;

    public ICollection<PurchaseOrder> PurchaseOrders { get; set; } = [];
}

public sealed class PurchaseOrder : BaseEntity
{
    public required string OrderNumber { get; set; }
    public Guid SupplierId { get; set; }
    public Supplier Supplier { get; set; } = null!;

    public Guid WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = null!;

    public PurchaseOrderStatus Status { get; set; } = PurchaseOrderStatus.Draft;
    public DateTime OrderDateUtc { get; set; } = DateTime.UtcNow;
    public DateTime? ExpectedDateUtc { get; set; }
    public decimal TotalAmount { get; set; }
    public string? Notes { get; set; }

    public ICollection<PurchaseOrderLine> Lines { get; set; } = [];

    public void RecalculateTotal()
    {
        TotalAmount = Lines.Sum(l => l.LineTotal);
    }

    public void Approve()
    {
        if (Status != PurchaseOrderStatus.Draft)
        {
            throw new BusinessRuleException($"Only Draft purchase orders can be approved. Current status: {Status}.");
        }

        if (Lines.Count == 0)
        {
            throw new BusinessRuleException("Cannot approve a purchase order without line items.");
        }

        Status = PurchaseOrderStatus.Approved;
    }

    public void Cancel()
    {
        if (Status is PurchaseOrderStatus.PartiallyReceived or PurchaseOrderStatus.Received)
        {
            throw new BusinessRuleException("Cannot cancel a purchase order that has already received goods.");
        }

        Status = PurchaseOrderStatus.Cancelled;
    }
}

public sealed class PurchaseOrderLine : BaseEntity
{
    public Guid PurchaseOrderId { get; set; }
    public PurchaseOrder PurchaseOrder { get; set; } = null!;

    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public decimal QuantityOrdered { get; set; }
    public decimal QuantityReceived { get; set; }
    public decimal UnitCost { get; set; }
    public decimal LineTotal => QuantityOrdered * UnitCost;
    public decimal RemainingQuantity => QuantityOrdered - QuantityReceived;
}

