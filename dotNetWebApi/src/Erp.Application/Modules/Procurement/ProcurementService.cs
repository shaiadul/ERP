using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Application.Modules.Accounting;
using Erp.Application.Modules.Inventory;
using Erp.Domain.Common;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Entities.Procurement;
using Erp.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Modules.Procurement;

public sealed record CreateSupplierRequest(string Code, string Name, string Email, string? Phone, string? Address, int PaymentTermsDays = 30);
public sealed record SupplierDto(Guid Id, string Code, string Name, string Email, string? Phone, string? Address, int PaymentTermsDays, bool IsActive);

public sealed record PurchaseOrderLineRequest(Guid ProductId, decimal QuantityOrdered, decimal UnitCost);
public sealed record CreatePurchaseOrderRequest(Guid SupplierId, Guid WarehouseId, DateTime? ExpectedDateUtc, string? Notes, IReadOnlyList<PurchaseOrderLineRequest> Lines);

public sealed record ReceiveLineRequest(Guid PurchaseOrderLineId, decimal QuantityReceived);
public sealed record ReceivePurchaseOrderRequest(IReadOnlyList<ReceiveLineRequest> Lines, string? Notes);

public sealed record PurchaseOrderLineDto(Guid Id, Guid ProductId, string ProductSku, string ProductName, decimal QuantityOrdered, decimal QuantityReceived, decimal UnitCost, decimal LineTotal);
public sealed record PurchaseOrderDto(
    Guid Id,
    string OrderNumber,
    Guid SupplierId,
    string SupplierName,
    Guid WarehouseId,
    string WarehouseCode,
    PurchaseOrderStatus Status,
    DateTime OrderDateUtc,
    DateTime? ExpectedDateUtc,
    decimal TotalAmount,
    string? Notes,
    IReadOnlyList<PurchaseOrderLineDto> Lines);

public sealed class CreateSupplierValidator : AbstractValidator<CreateSupplierRequest>
{
    public CreateSupplierValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.PaymentTermsDays).InclusiveBetween(0, 365);
    }
}

public sealed class CreatePurchaseOrderValidator : AbstractValidator<CreatePurchaseOrderRequest>
{
    public CreatePurchaseOrderValidator()
    {
        RuleFor(x => x.SupplierId).NotEmpty();
        RuleFor(x => x.WarehouseId).NotEmpty();
        RuleFor(x => x.Lines).NotEmpty();
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.ProductId).NotEmpty();
            line.RuleFor(l => l.QuantityOrdered).GreaterThan(0);
            line.RuleFor(l => l.UnitCost).GreaterThanOrEqualTo(0);
        });
    }
}

public sealed class ReceivePurchaseOrderValidator : AbstractValidator<ReceivePurchaseOrderRequest>
{
    public ReceivePurchaseOrderValidator()
    {
        RuleFor(x => x.Lines).NotEmpty();
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.PurchaseOrderLineId).NotEmpty();
            line.RuleFor(l => l.QuantityReceived).GreaterThan(0);
        });
    }
}

public interface IProcurementService
{
    Task<SupplierDto> CreateSupplierAsync(CreateSupplierRequest request, CancellationToken ct = default);
    Task<PagedResult<SupplierDto>> ListSuppliersAsync(PagedQuery query, CancellationToken ct = default);
    Task<PurchaseOrderDto> CreatePurchaseOrderAsync(CreatePurchaseOrderRequest request, CancellationToken ct = default);
    Task<PurchaseOrderDto> GetPurchaseOrderAsync(Guid id, CancellationToken ct = default);
    Task<PagedResult<PurchaseOrderDto>> ListPurchaseOrdersAsync(PagedQuery query, PurchaseOrderStatus? status = null, CancellationToken ct = default);
    Task<PurchaseOrderDto> ApprovePurchaseOrderAsync(Guid id, CancellationToken ct = default);
    Task<PurchaseOrderDto> ReceivePurchaseOrderAsync(Guid id, ReceivePurchaseOrderRequest request, CancellationToken ct = default);
    Task<PurchaseOrderDto> CancelPurchaseOrderAsync(Guid id, CancellationToken ct = default);
}

public sealed class ProcurementService(
    IApplicationDbContext db,
    IInventoryService inventoryService,
    IAccountingService accountingService) : IProcurementService
{
    public async Task<SupplierDto> CreateSupplierAsync(CreateSupplierRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Suppliers.AnyAsync(s => s.Code == code, ct))
        {
            throw new ConflictException($"Supplier with code '{code}' already exists.");
        }

        var supplier = new Supplier
        {
            Code = code,
            Name = request.Name.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Phone = request.Phone?.Trim(),
            Address = request.Address?.Trim(),
            PaymentTermsDays = request.PaymentTermsDays,
            IsActive = true
        };

        db.Suppliers.Add(supplier);
        await db.SaveChangesAsync(ct);

        return new SupplierDto(supplier.Id, supplier.Code, supplier.Name, supplier.Email, supplier.Phone, supplier.Address, supplier.PaymentTermsDays, supplier.IsActive);
    }

    public async Task<PagedResult<SupplierDto>> ListSuppliersAsync(PagedQuery query, CancellationToken ct = default)
    {
        var q = db.Suppliers.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(s => s.Code.ToLower().Contains(term) || s.Name.ToLower().Contains(term));
        }

        return await q
            .OrderBy(s => s.Code)
            .Select(s => new SupplierDto(s.Id, s.Code, s.Name, s.Email, s.Phone, s.Address, s.PaymentTermsDays, s.IsActive))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<PurchaseOrderDto> CreatePurchaseOrderAsync(CreatePurchaseOrderRequest request, CancellationToken ct = default)
    {
        if (!await db.Suppliers.AnyAsync(s => s.Id == request.SupplierId && s.IsActive, ct))
        {
            throw new NotFoundException(nameof(Supplier), request.SupplierId);
        }

        if (!await db.Warehouses.AnyAsync(w => w.Id == request.WarehouseId && w.IsActive, ct))
        {
            throw new NotFoundException(nameof(Warehouse), request.WarehouseId);
        }

        var productIds = request.Lines.Select(l => l.ProductId).Distinct().ToList();
        var activeProductsCount = await db.Products.CountAsync(p => productIds.Contains(p.Id) && p.IsActive, ct);
        if (activeProductsCount != productIds.Count)
        {
            throw new BusinessRuleException("One or more products do not exist or are inactive.");
        }

        var po = new PurchaseOrder
        {
            OrderNumber = $"PO-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            SupplierId = request.SupplierId,
            WarehouseId = request.WarehouseId,
            ExpectedDateUtc = request.ExpectedDateUtc?.ToUniversalTime(),
            Notes = request.Notes?.Trim(),
            Lines = request.Lines.Select(l => new PurchaseOrderLine
            {
                ProductId = l.ProductId,
                QuantityOrdered = l.QuantityOrdered,
                UnitCost = l.UnitCost
            }).ToList()
        };

        po.RecalculateTotal();
        db.PurchaseOrders.Add(po);
        await db.SaveChangesAsync(ct);

        return await GetPurchaseOrderAsync(po.Id, ct);
    }

    public async Task<PurchaseOrderDto> GetPurchaseOrderAsync(Guid id, CancellationToken ct = default)
    {
        var po = await db.PurchaseOrders
            .AsNoTracking()
            .Include(p => p.Supplier)
            .Include(p => p.Warehouse)
            .Include(p => p.Lines)
            .ThenInclude(l => l.Product)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new NotFoundException(nameof(PurchaseOrder), id);

        return MapPurchaseOrder(po);
    }

    public async Task<PagedResult<PurchaseOrderDto>> ListPurchaseOrdersAsync(
        PagedQuery query,
        PurchaseOrderStatus? status = null,
        CancellationToken ct = default)
    {
        var q = db.PurchaseOrders
            .AsNoTracking()
            .Include(p => p.Supplier)
            .Include(p => p.Warehouse)
            .Include(p => p.Lines)
            .ThenInclude(l => l.Product)
            .AsQueryable();

        if (status.HasValue)
        {
            q = q.Where(p => p.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(p => p.OrderNumber.ToLower().Contains(term) || p.Supplier.Name.ToLower().Contains(term));
        }

        var paged = await q.OrderByDescending(p => p.OrderDateUtc).ToPagedResultAsync(query, ct);
        return new PagedResult<PurchaseOrderDto>(
            paged.Items.Select(MapPurchaseOrder).ToList(),
            paged.TotalCount,
            paged.Page,
            paged.PageSize);
    }

    public async Task<PurchaseOrderDto> ApprovePurchaseOrderAsync(Guid id, CancellationToken ct = default)
    {
        var po = await db.PurchaseOrders
            .Include(p => p.Lines)
            .FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new NotFoundException(nameof(PurchaseOrder), id);

        po.Approve();
        await db.SaveChangesAsync(ct);

        return await GetPurchaseOrderAsync(po.Id, ct);
    }

    public async Task<PurchaseOrderDto> ReceivePurchaseOrderAsync(Guid id, ReceivePurchaseOrderRequest request, CancellationToken ct = default)
    {
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            var po = await db.PurchaseOrders
                .Include(p => p.Lines)
                .FirstOrDefaultAsync(p => p.Id == id, innerCt)
                ?? throw new NotFoundException(nameof(PurchaseOrder), id);

            if (po.Status is not (PurchaseOrderStatus.Approved or PurchaseOrderStatus.PartiallyReceived))
            {
                throw new BusinessRuleException($"Purchase order must be Approved or PartiallyReceived to receive goods. Current status: {po.Status}.");
            }

            decimal totalReceivedValue = 0m;
            foreach (var receiptLine in request.Lines)
            {
                var poLine = po.Lines.FirstOrDefault(l => l.Id == receiptLine.PurchaseOrderLineId)
                    ?? throw new NotFoundException(nameof(PurchaseOrderLine), receiptLine.PurchaseOrderLineId);

                if (receiptLine.QuantityReceived > poLine.RemainingQuantity)
                {
                    throw new BusinessRuleException(
                        $"Cannot receive {receiptLine.QuantityReceived} for line {poLine.Id}. Remaining ordered quantity is {poLine.RemainingQuantity}.");
                }

                poLine.QuantityReceived += receiptLine.QuantityReceived;
                totalReceivedValue += receiptLine.QuantityReceived * poLine.UnitCost;

                var stock = await inventoryService.GetOrCreateStockLevelAsync(poLine.ProductId, po.WarehouseId, innerCt);
                stock.Adjust(receiptLine.QuantityReceived);

                db.StockMovements.Add(new StockMovement
                {
                    ProductId = poLine.ProductId,
                    WarehouseId = po.WarehouseId,
                    MovementType = StockMovementType.Inbound,
                    Quantity = receiptLine.QuantityReceived,
                    ReferenceType = "PurchaseOrder",
                    ReferenceId = po.Id,
                    Notes = request.Notes?.Trim() ?? $"Received against {po.OrderNumber}"
                });
            }

            po.Status = po.Lines.All(l => l.RemainingQuantity == 0)
                ? PurchaseOrderStatus.Received
                : PurchaseOrderStatus.PartiallyReceived;

            if (totalReceivedValue > 0)
            {
                await accountingService.PostSystemJournalAsync(
                    $"Inventory receipt for {po.OrderNumber}",
                    po.OrderNumber,
                    [
                        (SystemAccountCodes.InventoryAsset, totalReceivedValue, 0m, $"Inventory received ({po.OrderNumber})"),
                        (SystemAccountCodes.AccountsPayable, 0m, totalReceivedValue, $"Payable accrued ({po.OrderNumber})")
                    ],
                    innerCt);
            }

            await db.SaveChangesAsync(innerCt);
        }, ct);

        return await GetPurchaseOrderAsync(id, ct);
    }

    public async Task<PurchaseOrderDto> CancelPurchaseOrderAsync(Guid id, CancellationToken ct = default)
    {
        var po = await db.PurchaseOrders.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new NotFoundException(nameof(PurchaseOrder), id);

        po.Cancel();
        await db.SaveChangesAsync(ct);

        return await GetPurchaseOrderAsync(po.Id, ct);
    }

    private static PurchaseOrderDto MapPurchaseOrder(PurchaseOrder po) =>
        new(
            po.Id,
            po.OrderNumber,
            po.SupplierId,
            po.Supplier.Name,
            po.WarehouseId,
            po.Warehouse.Code,
            po.Status,
            po.OrderDateUtc,
            po.ExpectedDateUtc,
            po.TotalAmount,
            po.Notes,
            po.Lines.Select(l => new PurchaseOrderLineDto(
                l.Id,
                l.ProductId,
                l.Product.Sku,
                l.Product.Name,
                l.QuantityOrdered,
                l.QuantityReceived,
                l.UnitCost,
                l.LineTotal)).ToList());
}

