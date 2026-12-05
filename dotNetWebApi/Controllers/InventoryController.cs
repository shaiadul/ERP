using Asp.Versioning;
using Erp.Application.Common;
using Erp.Application.Modules.Inventory;
using Erp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace dotNetWebApi.Controllers;

[ApiController]
[ApiVersion(1.0)]
[Authorize]
[Route("api/v{version:apiVersion}/inventory")]
public sealed class InventoryController(IInventoryService inventoryService) : ControllerBase
{
    [HttpPost("warehouses")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.InventoryManager}")]
    public async Task<ActionResult<WarehouseDto>> CreateWarehouse([FromBody] CreateWarehouseRequest request, CancellationToken ct)
    {
        var created = await inventoryService.CreateWarehouseAsync(request, ct);
        return Created($"/api/v1/inventory/warehouses/{created.Id}", created);
    }

    [HttpGet("warehouses")]
    public async Task<ActionResult<PagedResult<WarehouseDto>>> ListWarehouses([FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await inventoryService.ListWarehousesAsync(query, ct));

    [HttpPost("products")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.InventoryManager}")]
    public async Task<ActionResult<ProductDto>> CreateProduct([FromBody] CreateProductRequest request, CancellationToken ct)
    {
        var created = await inventoryService.CreateProductAsync(request, ct);
        return Created($"/api/v1/inventory/products/{created.Id}", created);
    }

    [HttpPut("products/{productId:guid}")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.InventoryManager}")]
    public async Task<ActionResult<ProductDto>> UpdateProduct(Guid productId, [FromBody] UpdateProductRequest request, CancellationToken ct) =>
        Ok(await inventoryService.UpdateProductAsync(productId, request, ct));

    [HttpGet("products")]
    public async Task<ActionResult<PagedResult<ProductDto>>> ListProducts([FromQuery] PagedQuery query, [FromQuery] string? category, CancellationToken ct) =>
        Ok(await inventoryService.ListProductsAsync(query, category, ct));

    [HttpPost("stock/adjust")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.InventoryManager}")]
    public async Task<ActionResult<StockLevelDto>> AdjustStock([FromBody] AdjustStockRequest request, CancellationToken ct) =>
        Ok(await inventoryService.AdjustStockAsync(request, ct));

    [HttpPost("stock/transfer")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.InventoryManager}")]
    public async Task<IActionResult> TransferStock([FromBody] TransferStockRequest request, CancellationToken ct)
    {
        await inventoryService.TransferStockAsync(request, ct);
        return NoContent();
    }

    [HttpGet("stock")]
    public async Task<ActionResult<PagedResult<StockLevelDto>>> ListStockLevels(
        [FromQuery] PagedQuery query,
        [FromQuery] Guid? warehouseId,
        [FromQuery] bool lowStockOnly = false,
        CancellationToken ct = default) =>
        Ok(await inventoryService.ListStockLevelsAsync(query, warehouseId, lowStockOnly, ct));

    [HttpGet("movements")]
    public async Task<ActionResult<PagedResult<StockMovementDto>>> ListStockMovements(
        [FromQuery] PagedQuery query,
        [FromQuery] Guid? productId,
        CancellationToken ct) =>
        Ok(await inventoryService.ListStockMovementsAsync(query, productId, ct));
}

