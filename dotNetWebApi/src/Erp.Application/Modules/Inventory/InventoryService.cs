using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Domain.Common;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Modules.Inventory;

public sealed record CreateWarehouseRequest(string Code, string Name, string? Location);
public sealed record WarehouseDto(Guid Id, string Code, string Name, string? Location, bool IsActive);

public sealed record CreateProductRequest(
    string Sku,
    string Name,
    string? Description,
    string Category,
    string UnitOfMeasure,
    decimal UnitCost,
    decimal UnitPrice,
    decimal ReorderLevel);

public sealed record UpdateProductRequest(
    string Name,
    string? Description,
    string Category,
    string UnitOfMeasure,
    decimal UnitCost,
    decimal UnitPrice,
    decimal ReorderLevel,
    bool IsActive);

public sealed record ProductDto(
    Guid Id,
    string Sku,
    string Name,
    string? Description,
    string Category,
    string UnitOfMeasure,
    decimal UnitCost,
    decimal UnitPrice,
    decimal ReorderLevel,
    bool IsActive);

public sealed record AdjustStockRequest(Guid ProductId, Guid WarehouseId, decimal DeltaQuantity, string? Notes);
public sealed record TransferStockRequest(Guid ProductId, Guid FromWarehouseId, Guid ToWarehouseId, decimal Quantity, string? Notes);

public sealed record StockLevelDto(
    Guid Id,
    Guid ProductId,
    string ProductSku,
    string ProductName,
    Guid WarehouseId,
    string WarehouseCode,
    string WarehouseName,
    decimal QuantityOnHand,
    decimal QuantityReserved,
    decimal AvailableQuantity,
    decimal ReorderLevel,
    bool IsLowStock);

public sealed record StockMovementDto(
    Guid Id,
    Guid ProductId,
    string ProductSku,
    Guid WarehouseId,
    string WarehouseCode,
    StockMovementType MovementType,
    decimal Quantity,
    string? ReferenceType,
    Guid? ReferenceId,
    string? Notes,
    DateTime OccurredAtUtc);

public sealed class CreateWarehouseValidator : AbstractValidator<CreateWarehouseRequest>
{
    public CreateWarehouseValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
    }
}

public sealed class CreateProductValidator : AbstractValidator<CreateProductRequest>
{
    public CreateProductValidator()
    {
        RuleFor(x => x.Sku).NotEmpty().MaximumLength(50);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Category).NotEmpty().MaximumLength(100);
        RuleFor(x => x.UnitOfMeasure).NotEmpty().MaximumLength(20);
        RuleFor(x => x.UnitCost).GreaterThanOrEqualTo(0);
        RuleFor(x => x.UnitPrice).GreaterThanOrEqualTo(0);
        RuleFor(x => x.ReorderLevel).GreaterThanOrEqualTo(0);
    }
}

public sealed class AdjustStockValidator : AbstractValidator<AdjustStockRequest>
{
    public AdjustStockValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.WarehouseId).NotEmpty();
        RuleFor(x => x.DeltaQuantity).NotEqual(0);
    }
}

public sealed class TransferStockValidator : AbstractValidator<TransferStockRequest>
{
    public TransferStockValidator()
    {
        RuleFor(x => x.ProductId).NotEmpty();
        RuleFor(x => x.FromWarehouseId).NotEmpty();
        RuleFor(x => x.ToWarehouseId).NotEmpty().NotEqual(x => x.FromWarehouseId);
        RuleFor(x => x.Quantity).GreaterThan(0);
    }
}

public interface IInventoryService
{
    Task<WarehouseDto> CreateWarehouseAsync(CreateWarehouseRequest request, CancellationToken ct = default);
    Task<PagedResult<WarehouseDto>> ListWarehousesAsync(PagedQuery query, CancellationToken ct = default);
    Task<ProductDto> CreateProductAsync(CreateProductRequest request, CancellationToken ct = default);
    Task<ProductDto> UpdateProductAsync(Guid productId, UpdateProductRequest request, CancellationToken ct = default);
    Task<PagedResult<ProductDto>> ListProductsAsync(PagedQuery query, string? category = null, CancellationToken ct = default);
    Task<StockLevelDto> AdjustStockAsync(AdjustStockRequest request, CancellationToken ct = default);
    Task TransferStockAsync(TransferStockRequest request, CancellationToken ct = default);
    Task<PagedResult<StockLevelDto>> ListStockLevelsAsync(PagedQuery query, Guid? warehouseId = null, bool lowStockOnly = false, CancellationToken ct = default);
    Task<PagedResult<StockMovementDto>> ListStockMovementsAsync(PagedQuery query, Guid? productId = null, CancellationToken ct = default);
    Task<StockLevel> GetOrCreateStockLevelAsync(Guid productId, Guid warehouseId, CancellationToken ct = default);
}

public sealed class InventoryService(IApplicationDbContext db) : IInventoryService
{
    public async Task<WarehouseDto> CreateWarehouseAsync(CreateWarehouseRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Warehouses.AnyAsync(w => w.Code == code, ct))
        {
            throw new ConflictException($"Warehouse with code '{code}' already exists.");
        }

        var warehouse = new Warehouse
        {
            Code = code,
            Name = request.Name.Trim(),
            Location = request.Location?.Trim(),
            IsActive = true
        };

        db.Warehouses.Add(warehouse);
        await db.SaveChangesAsync(ct);

        return new WarehouseDto(warehouse.Id, warehouse.Code, warehouse.Name, warehouse.Location, warehouse.IsActive);
    }

    public async Task<PagedResult<WarehouseDto>> ListWarehousesAsync(PagedQuery query, CancellationToken ct = default)
    {
        var q = db.Warehouses.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(w => w.Code.ToLower().Contains(term) || w.Name.ToLower().Contains(term));
        }

        return await q
            .OrderBy(w => w.Code)
            .Select(w => new WarehouseDto(w.Id, w.Code, w.Name, w.Location, w.IsActive))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<ProductDto> CreateProductAsync(CreateProductRequest request, CancellationToken ct = default)
    {
        var sku = request.Sku.Trim().ToUpperInvariant();
        if (await db.Products.AnyAsync(p => p.Sku == sku, ct))
        {
            throw new ConflictException($"Product with SKU '{sku}' already exists.");
        }

        var product = new Product
        {
            Sku = sku,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim(),
            Category = request.Category.Trim(),
            UnitOfMeasure = request.UnitOfMeasure.Trim().ToUpperInvariant(),
            UnitCost = request.UnitCost,
            UnitPrice = request.UnitPrice,
            ReorderLevel = request.ReorderLevel,
            IsActive = true
        };

        db.Products.Add(product);
        await db.SaveChangesAsync(ct);

        return MapProduct(product);
    }

    public async Task<ProductDto> UpdateProductAsync(Guid productId, UpdateProductRequest request, CancellationToken ct = default)
    {
        var product = await db.Products.FirstOrDefaultAsync(p => p.Id == productId, ct)
            ?? throw new NotFoundException(nameof(Product), productId);

        product.Name = request.Name.Trim();
        product.Description = request.Description?.Trim();
        product.Category = request.Category.Trim();
        product.UnitOfMeasure = request.UnitOfMeasure.Trim().ToUpperInvariant();
        product.UnitCost = request.UnitCost;
        product.UnitPrice = request.UnitPrice;
        product.ReorderLevel = request.ReorderLevel;
        product.IsActive = request.IsActive;

        await db.SaveChangesAsync(ct);
        return MapProduct(product);
    }

    public async Task<PagedResult<ProductDto>> ListProductsAsync(PagedQuery query, string? category = null, CancellationToken ct = default)
    {
        var q = db.Products.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(category))
        {
            var cat = category.Trim().ToLowerInvariant();
            q = q.Where(p => p.Category.ToLower() == cat);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(p => p.Sku.ToLower().Contains(term) || p.Name.ToLower().Contains(term));
        }

        return await q
            .OrderBy(p => p.Sku)
            .Select(p => new ProductDto(
                p.Id, p.Sku, p.Name, p.Description, p.Category, p.UnitOfMeasure,
                p.UnitCost, p.UnitPrice, p.ReorderLevel, p.IsActive))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<StockLevelDto> AdjustStockAsync(AdjustStockRequest request, CancellationToken ct = default)
    {
        StockLevel stock = null!;
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            stock = await GetOrCreateStockLevelAsync(request.ProductId, request.WarehouseId, innerCt);
            stock.Adjust(request.DeltaQuantity);

            db.StockMovements.Add(new StockMovement
            {
                ProductId = request.ProductId,
                WarehouseId = request.WarehouseId,
                MovementType = StockMovementType.Adjustment,
                Quantity = request.DeltaQuantity,
                ReferenceType = "ManualAdjustment",
                Notes = request.Notes?.Trim()
            });

            await db.SaveChangesAsync(innerCt);
        }, ct);

        return await db.StockLevels
            .AsNoTracking()
            .Where(s => s.Id == stock.Id)
            .Select(s => new StockLevelDto(
                s.Id,
                s.ProductId,
                s.Product.Sku,
                s.Product.Name,
                s.WarehouseId,
                s.Warehouse.Code,
                s.Warehouse.Name,
                s.QuantityOnHand,
                s.QuantityReserved,
                s.QuantityOnHand - s.QuantityReserved,
                s.Product.ReorderLevel,
                (s.QuantityOnHand - s.QuantityReserved) <= s.Product.ReorderLevel))
            .FirstAsync(ct);
    }

    public async Task TransferStockAsync(TransferStockRequest request, CancellationToken ct = default)
    {
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            var source = await GetOrCreateStockLevelAsync(request.ProductId, request.FromWarehouseId, innerCt);
            if (source.AvailableQuantity < request.Quantity)
            {
                throw new BusinessRuleException(
                    $"Insufficient available stock in source warehouse. Available: {source.AvailableQuantity}, requested: {request.Quantity}.");
            }

            var destination = await GetOrCreateStockLevelAsync(request.ProductId, request.ToWarehouseId, innerCt);

            source.Adjust(-request.Quantity);
            destination.Adjust(request.Quantity);

            var transferId = Guid.NewGuid();
            db.StockMovements.Add(new StockMovement
            {
                ProductId = request.ProductId,
                WarehouseId = request.FromWarehouseId,
                MovementType = StockMovementType.TransferOut,
                Quantity = -request.Quantity,
                ReferenceType = "StockTransfer",
                ReferenceId = transferId,
                Notes = request.Notes?.Trim()
            });
            db.StockMovements.Add(new StockMovement
            {
                ProductId = request.ProductId,
                WarehouseId = request.ToWarehouseId,
                MovementType = StockMovementType.TransferIn,
                Quantity = request.Quantity,
                ReferenceType = "StockTransfer",
                ReferenceId = transferId,
                Notes = request.Notes?.Trim()
            });

            await db.SaveChangesAsync(innerCt);
        }, ct);
    }

    public async Task<PagedResult<StockLevelDto>> ListStockLevelsAsync(
        PagedQuery query,
        Guid? warehouseId = null,
        bool lowStockOnly = false,
        CancellationToken ct = default)
    {
        var q = db.StockLevels.AsNoTracking().AsQueryable();

        if (warehouseId.HasValue)
        {
            q = q.Where(s => s.WarehouseId == warehouseId.Value);
        }

        if (lowStockOnly)
        {
            q = q.Where(s => (s.QuantityOnHand - s.QuantityReserved) <= s.Product.ReorderLevel);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(s =>
                s.Product.Sku.ToLower().Contains(term) ||
                s.Product.Name.ToLower().Contains(term) ||
                s.Warehouse.Code.ToLower().Contains(term));
        }

        return await q
            .OrderBy(s => s.Product.Sku)
            .Select(s => new StockLevelDto(
                s.Id,
                s.ProductId,
                s.Product.Sku,
                s.Product.Name,
                s.WarehouseId,
                s.Warehouse.Code,
                s.Warehouse.Name,
                s.QuantityOnHand,
                s.QuantityReserved,
                s.QuantityOnHand - s.QuantityReserved,
                s.Product.ReorderLevel,
                (s.QuantityOnHand - s.QuantityReserved) <= s.Product.ReorderLevel))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<PagedResult<StockMovementDto>> ListStockMovementsAsync(
        PagedQuery query,
        Guid? productId = null,
        CancellationToken ct = default)
    {
        var q = db.StockMovements.AsNoTracking().AsQueryable();
        if (productId.HasValue)
        {
            q = q.Where(m => m.ProductId == productId.Value);
        }

        return await q
            .OrderByDescending(m => m.OccurredAtUtc)
            .Select(m => new StockMovementDto(
                m.Id,
                m.ProductId,
                m.Product.Sku,
                m.WarehouseId,
                m.Warehouse.Code,
                m.MovementType,
                m.Quantity,
                m.ReferenceType,
                m.ReferenceId,
                m.Notes,
                m.OccurredAtUtc))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<StockLevel> GetOrCreateStockLevelAsync(Guid productId, Guid warehouseId, CancellationToken ct = default)
    {
        if (!await db.Products.AnyAsync(p => p.Id == productId && p.IsActive, ct))
        {
            throw new NotFoundException(nameof(Product), productId);
        }

        if (!await db.Warehouses.AnyAsync(w => w.Id == warehouseId && w.IsActive, ct))
        {
            throw new NotFoundException(nameof(Warehouse), warehouseId);
        }

        var stock = await db.StockLevels
            .FirstOrDefaultAsync(s => s.ProductId == productId && s.WarehouseId == warehouseId, ct);

        if (stock is not null)
        {
            return stock;
        }

        stock = new StockLevel
        {
            ProductId = productId,
            WarehouseId = warehouseId,
            QuantityOnHand = 0,
            QuantityReserved = 0
        };
        db.StockLevels.Add(stock);
        return stock;
    }

    private static ProductDto MapProduct(Product p) =>
        new(p.Id, p.Sku, p.Name, p.Description, p.Category, p.UnitOfMeasure,
            p.UnitCost, p.UnitPrice, p.ReorderLevel, p.IsActive);
}

