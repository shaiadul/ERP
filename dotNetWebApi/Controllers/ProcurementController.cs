using Asp.Versioning;
using Erp.Application.Common;
using Erp.Application.Modules.Procurement;
using Erp.Domain.Common;
using Erp.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace dotNetWebApi.Controllers;

[ApiController]
[ApiVersion(1.0)]
[Authorize]
[Route("api/v{version:apiVersion}/procurement")]
public sealed class ProcurementController(IProcurementService procurementService) : ControllerBase
{
    [HttpPost("suppliers")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.ProcurementManager}")]
    public async Task<ActionResult<SupplierDto>> CreateSupplier([FromBody] CreateSupplierRequest request, CancellationToken ct)
    {
        var created = await procurementService.CreateSupplierAsync(request, ct);
        return Created($"/api/v1/procurement/suppliers/{created.Id}", created);
    }

    [HttpGet("suppliers")]
    public async Task<ActionResult<PagedResult<SupplierDto>>> ListSuppliers([FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await procurementService.ListSuppliersAsync(query, ct));

    [HttpPost("purchase-orders")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.ProcurementManager}")]
    public async Task<ActionResult<PurchaseOrderDto>> CreatePurchaseOrder([FromBody] CreatePurchaseOrderRequest request, CancellationToken ct)
    {
        var created = await procurementService.CreatePurchaseOrderAsync(request, ct);
        return CreatedAtAction(nameof(GetPurchaseOrder), new { id = created.Id }, created);
    }

    [HttpGet("purchase-orders/{id:guid}")]
    public async Task<ActionResult<PurchaseOrderDto>> GetPurchaseOrder(Guid id, CancellationToken ct) =>
        Ok(await procurementService.GetPurchaseOrderAsync(id, ct));

    [HttpGet("purchase-orders")]
    public async Task<ActionResult<PagedResult<PurchaseOrderDto>>> ListPurchaseOrders(
        [FromQuery] PagedQuery query,
        [FromQuery] PurchaseOrderStatus? status,
        CancellationToken ct) =>
        Ok(await procurementService.ListPurchaseOrdersAsync(query, status, ct));

    [HttpPost("purchase-orders/{id:guid}/approve")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.ProcurementManager},{Roles.FinanceManager}")]
    public async Task<ActionResult<PurchaseOrderDto>> ApprovePurchaseOrder(Guid id, CancellationToken ct) =>
        Ok(await procurementService.ApprovePurchaseOrderAsync(id, ct));

    [HttpPost("purchase-orders/{id:guid}/receive")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.ProcurementManager},{Roles.InventoryManager}")]
    public async Task<ActionResult<PurchaseOrderDto>> ReceivePurchaseOrder(
        Guid id,
        [FromBody] ReceivePurchaseOrderRequest request,
        CancellationToken ct) =>
        Ok(await procurementService.ReceivePurchaseOrderAsync(id, request, ct));

    [HttpPost("purchase-orders/{id:guid}/cancel")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.ProcurementManager}")]
    public async Task<ActionResult<PurchaseOrderDto>> CancelPurchaseOrder(Guid id, CancellationToken ct) =>
        Ok(await procurementService.CancelPurchaseOrderAsync(id, ct));
}

