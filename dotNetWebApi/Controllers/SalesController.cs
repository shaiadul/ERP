using Asp.Versioning;
using Erp.Application.Common;
using Erp.Application.Modules.Sales;
using Erp.Domain.Common;
using Erp.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace dotNetWebApi.Controllers;

[ApiController]
[ApiVersion(1.0)]
[Authorize]
[Route("api/v{version:apiVersion}/sales")]
public sealed class SalesController(ISalesService salesService) : ControllerBase
{
    [HttpPost("customers")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.SalesManager}")]
    public async Task<ActionResult<CustomerDto>> CreateCustomer([FromBody] CreateCustomerRequest request, CancellationToken ct)
    {
        var created = await salesService.CreateCustomerAsync(request, ct);
        return Created($"/api/v1/sales/customers/{created.Id}", created);
    }

    [HttpGet("customers")]
    public async Task<ActionResult<PagedResult<CustomerDto>>> ListCustomers([FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await salesService.ListCustomersAsync(query, ct));

    [HttpPost("orders")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.SalesManager}")]
    public async Task<ActionResult<SalesOrderDto>> CreateSalesOrder([FromBody] CreateSalesOrderRequest request, CancellationToken ct)
    {
        var created = await salesService.CreateSalesOrderAsync(request, ct);
        return CreatedAtAction(nameof(GetSalesOrder), new { id = created.Id }, created);
    }

    [HttpGet("orders/{id:guid}")]
    public async Task<ActionResult<SalesOrderDto>> GetSalesOrder(Guid id, CancellationToken ct) =>
        Ok(await salesService.GetSalesOrderAsync(id, ct));

    [HttpGet("orders")]
    public async Task<ActionResult<PagedResult<SalesOrderDto>>> ListSalesOrders(
        [FromQuery] PagedQuery query,
        [FromQuery] SalesOrderStatus? status,
        CancellationToken ct) =>
        Ok(await salesService.ListSalesOrdersAsync(query, status, ct));

    [HttpPost("orders/{id:guid}/confirm")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.SalesManager}")]
    public async Task<ActionResult<SalesOrderDto>> ConfirmSalesOrder(Guid id, CancellationToken ct) =>
        Ok(await salesService.ConfirmSalesOrderAsync(id, ct));

    [HttpPost("orders/{id:guid}/fulfill")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.SalesManager},{Roles.InventoryManager}")]
    public async Task<ActionResult<InvoiceDto>> FulfillSalesOrder(
        Guid id,
        [FromBody] FulfillSalesOrderRequest request,
        CancellationToken ct) =>
        Ok(await salesService.FulfillSalesOrderAsync(id, request, ct));

    [HttpPost("orders/{id:guid}/cancel")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.SalesManager}")]
    public async Task<ActionResult<SalesOrderDto>> CancelSalesOrder(Guid id, CancellationToken ct) =>
        Ok(await salesService.CancelSalesOrderAsync(id, ct));

    [HttpGet("invoices/{id:guid}")]
    public async Task<ActionResult<InvoiceDto>> GetInvoice(Guid id, CancellationToken ct) =>
        Ok(await salesService.GetInvoiceAsync(id, ct));

    [HttpGet("invoices")]
    public async Task<ActionResult<PagedResult<InvoiceDto>>> ListInvoices(
        [FromQuery] PagedQuery query,
        [FromQuery] InvoiceStatus? status,
        CancellationToken ct) =>
        Ok(await salesService.ListInvoicesAsync(query, status, ct));

    [HttpPost("invoices/{invoiceId:guid}/payments")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.SalesManager},{Roles.FinanceManager}")]
    public async Task<ActionResult<InvoiceDto>> RecordPayment(
        Guid invoiceId,
        [FromBody] RecordPaymentRequest request,
        CancellationToken ct) =>
        Ok(await salesService.RecordPaymentAsync(invoiceId, request, ct));
}

