using Erp.Domain.Common;
using Erp.Domain.Enums;

namespace Erp.Domain.Entities.Inventory;

public sealed class Warehouse : BaseEntity
{
    public required string Code { get; set; }
    public required string Name { get; set; }
    public string? Location { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<StockLevel> StockLevels { get; set; } = [];
}

public sealed class Product : BaseEntity
{
    public required string Sku { get; set; }
    public required string Name { get; set; }
    public string? Description { get; set; }
    public required string Category { get; set; }
    public string UnitOfMeasure { get; set; } = "EA";
    public decimal UnitCost { get; set; }
    public decimal UnitPrice { get; set; }
    public decimal ReorderLevel { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<StockLevel> StockLevels { get; set; } = [];
}

public sealed class StockLevel : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public Guid WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = null!;

    public decimal QuantityOnHand { get; set; }
    public decimal QuantityReserved { get; set; }
    public decimal AvailableQuantity => QuantityOnHand - QuantityReserved;

    public void Reserve(decimal quantity)
    {
        if (quantity <= 0)
        {
            throw new BusinessRuleException("Reservation quantity must be greater than zero.");
        }

        if (AvailableQuantity < quantity)
        {
            throw new BusinessRuleException(
                $"Insufficient available stock for product {ProductId} in warehouse {WarehouseId}. Available: {AvailableQuantity}, requested: {quantity}.");
        }

        QuantityReserved += quantity;
    }

    public void ReleaseReservation(decimal quantity)
    {
        if (quantity <= 0)
        {
            throw new BusinessRuleException("Release quantity must be greater than zero.");
        }

        QuantityReserved = Math.Max(0, QuantityReserved - quantity);
    }

    public void DeductReserved(decimal quantity)
    {
        if (quantity <= 0)
        {
            throw new BusinessRuleException("Deduction quantity must be greater than zero.");
        }

        if (QuantityOnHand < quantity)
        {
            throw new BusinessRuleException(
                $"Insufficient on-hand stock for product {ProductId}. On hand: {QuantityOnHand}, requested: {quantity}.");
        }

        QuantityOnHand -= quantity;
        QuantityReserved = Math.Max(0, QuantityReserved - quantity);
    }

    public void Adjust(decimal delta)
    {
        if (QuantityOnHand + delta < 0)
        {
            throw new BusinessRuleException(
                $"Stock cannot become negative. Current on-hand: {QuantityOnHand}, adjustment: {delta}.");
        }

        if (QuantityOnHand + delta < QuantityReserved)
        {
            throw new BusinessRuleException(
                $"Stock on-hand ({QuantityOnHand + delta}) cannot fall below reserved quantity ({QuantityReserved}).");
        }

        QuantityOnHand += delta;
    }
}

public sealed class StockMovement : BaseEntity
{
    public Guid ProductId { get; set; }
    public Product Product { get; set; } = null!;

    public Guid WarehouseId { get; set; }
    public Warehouse Warehouse { get; set; } = null!;

    public StockMovementType MovementType { get; set; }
    public decimal Quantity { get; set; }
    public string? ReferenceType { get; set; }
    public Guid? ReferenceId { get; set; }
    public string? Notes { get; set; }
    public DateTime OccurredAtUtc { get; set; } = DateTime.UtcNow;
}

