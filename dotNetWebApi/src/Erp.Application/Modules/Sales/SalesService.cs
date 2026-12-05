using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Application.Modules.Accounting;
using Erp.Application.Modules.Inventory;
using Erp.Domain.Common;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Entities.Sales;
using Erp.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Modules.Sales;

public sealed record CreateCustomerRequest(string Code, string Name, string Email, string? Phone, string? BillingAddress, decimal CreditLimit = 50_000m);
public sealed record CustomerDto(Guid Id, string Code, string Name, string Email, string? Phone, string? BillingAddress, decimal CreditLimit, bool IsActive);

public sealed record SalesOrderLineRequest(Guid ProductId, decimal Quantity, decimal? UnitPriceOverride = null);
public sealed record CreateSalesOrderRequest(Guid CustomerId, Guid WarehouseId, string? Notes, IReadOnlyList<SalesOrderLineRequest> Lines);
public sealed record FulfillSalesOrderRequest(decimal TaxRatePercent = 0m, int PaymentDueDays = 30);
public sealed record RecordPaymentRequest(decimal Amount, PaymentMethod Method = PaymentMethod.BankTransfer, string? Reference = null);

public sealed record SalesOrderLineDto(Guid Id, Guid ProductId, string ProductSku, string ProductName, decimal Quantity, decimal UnitPrice, decimal LineTotal);
public sealed record SalesOrderDto(
    Guid Id,
    string OrderNumber,
    Guid CustomerId,
    string CustomerName,
    Guid WarehouseId,
    string WarehouseCode,
    SalesOrderStatus Status,
    DateTime OrderDateUtc,
    decimal TotalAmount,
    string? Notes,
    Guid? InvoiceId,
    IReadOnlyList<SalesOrderLineDto> Lines);

public sealed record PaymentDto(Guid Id, decimal Amount, DateTime PaymentDateUtc, PaymentMethod Method, string? Reference);
public sealed record InvoiceDto(
    Guid Id,
    string InvoiceNumber,
    Guid SalesOrderId,
    string SalesOrderNumber,
    Guid CustomerId,
    string CustomerName,
    InvoiceStatus Status,
    DateTime IssueDateUtc,
    DateTime DueDateUtc,
    decimal SubTotal,
    decimal TaxAmount,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal BalanceDue,
    IReadOnlyList<PaymentDto> Payments);

public sealed class CreateCustomerValidator : AbstractValidator<CreateCustomerRequest>
{
    public CreateCustomerValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(30);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.CreditLimit).GreaterThanOrEqualTo(0);
    }
}

public sealed class CreateSalesOrderValidator : AbstractValidator<CreateSalesOrderRequest>
{
    public CreateSalesOrderValidator()
    {
        RuleFor(x => x.CustomerId).NotEmpty();
        RuleFor(x => x.WarehouseId).NotEmpty();
        RuleFor(x => x.Lines).NotEmpty();
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.ProductId).NotEmpty();
            line.RuleFor(l => l.Quantity).GreaterThan(0);
            line.RuleFor(l => l.UnitPriceOverride).GreaterThanOrEqualTo(0).When(l => l.UnitPriceOverride.HasValue);
        });
    }
}

public sealed class FulfillSalesOrderValidator : AbstractValidator<FulfillSalesOrderRequest>
{
    public FulfillSalesOrderValidator()
    {
        RuleFor(x => x.TaxRatePercent).InclusiveBetween(0m, 100m);
        RuleFor(x => x.PaymentDueDays).InclusiveBetween(0, 365);
    }
}

public sealed class RecordPaymentValidator : AbstractValidator<RecordPaymentRequest>
{
    public RecordPaymentValidator()
    {
        RuleFor(x => x.Amount).GreaterThan(0);
        RuleFor(x => x.Method).IsInEnum();
    }
}

public interface ISalesService
{
    Task<CustomerDto> CreateCustomerAsync(CreateCustomerRequest request, CancellationToken ct = default);
    Task<PagedResult<CustomerDto>> ListCustomersAsync(PagedQuery query, CancellationToken ct = default);
    Task<SalesOrderDto> CreateSalesOrderAsync(CreateSalesOrderRequest request, CancellationToken ct = default);
    Task<SalesOrderDto> GetSalesOrderAsync(Guid id, CancellationToken ct = default);
    Task<PagedResult<SalesOrderDto>> ListSalesOrdersAsync(PagedQuery query, SalesOrderStatus? status = null, CancellationToken ct = default);
    Task<SalesOrderDto> ConfirmSalesOrderAsync(Guid id, CancellationToken ct = default);
    Task<InvoiceDto> FulfillSalesOrderAsync(Guid id, FulfillSalesOrderRequest request, CancellationToken ct = default);
    Task<SalesOrderDto> CancelSalesOrderAsync(Guid id, CancellationToken ct = default);
    Task<InvoiceDto> GetInvoiceAsync(Guid id, CancellationToken ct = default);
    Task<PagedResult<InvoiceDto>> ListInvoicesAsync(PagedQuery query, InvoiceStatus? status = null, CancellationToken ct = default);
    Task<InvoiceDto> RecordPaymentAsync(Guid invoiceId, RecordPaymentRequest request, CancellationToken ct = default);
}

public sealed class SalesService(
    IApplicationDbContext db,
    IInventoryService inventoryService,
    IAccountingService accountingService) : ISalesService
{
    public async Task<CustomerDto> CreateCustomerAsync(CreateCustomerRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Customers.AnyAsync(c => c.Code == code, ct))
        {
            throw new ConflictException($"Customer with code '{code}' already exists.");
        }

        var customer = new Customer
        {
            Code = code,
            Name = request.Name.Trim(),
            Email = request.Email.Trim().ToLowerInvariant(),
            Phone = request.Phone?.Trim(),
            BillingAddress = request.BillingAddress?.Trim(),
            CreditLimit = request.CreditLimit,
            IsActive = true
        };

        db.Customers.Add(customer);
        await db.SaveChangesAsync(ct);

        return new CustomerDto(customer.Id, customer.Code, customer.Name, customer.Email, customer.Phone, customer.BillingAddress, customer.CreditLimit, customer.IsActive);
    }

    public async Task<PagedResult<CustomerDto>> ListCustomersAsync(PagedQuery query, CancellationToken ct = default)
    {
        var q = db.Customers.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(c => c.Code.ToLower().Contains(term) || c.Name.ToLower().Contains(term));
        }

        return await q
            .OrderBy(c => c.Code)
            .Select(c => new CustomerDto(c.Id, c.Code, c.Name, c.Email, c.Phone, c.BillingAddress, c.CreditLimit, c.IsActive))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<SalesOrderDto> CreateSalesOrderAsync(CreateSalesOrderRequest request, CancellationToken ct = default)
    {
        if (!await db.Customers.AnyAsync(c => c.Id == request.CustomerId && c.IsActive, ct))
        {
            throw new NotFoundException(nameof(Customer), request.CustomerId);
        }

        if (!await db.Warehouses.AnyAsync(w => w.Id == request.WarehouseId && w.IsActive, ct))
        {
            throw new NotFoundException(nameof(Warehouse), request.WarehouseId);
        }

        var productIds = request.Lines.Select(l => l.ProductId).Distinct().ToList();
        var products = await db.Products
            .Where(p => productIds.Contains(p.Id) && p.IsActive)
            .ToDictionaryAsync(p => p.Id, ct);

        if (products.Count != productIds.Count)
        {
            throw new BusinessRuleException("One or more products do not exist or are inactive.");
        }

        var so = new SalesOrder
        {
            OrderNumber = $"SO-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
            CustomerId = request.CustomerId,
            WarehouseId = request.WarehouseId,
            Notes = request.Notes?.Trim(),
            Lines = request.Lines.Select(l => new SalesOrderLine
            {
                ProductId = l.ProductId,
                Quantity = l.Quantity,
                UnitPrice = l.UnitPriceOverride ?? products[l.ProductId].UnitPrice
            }).ToList()
        };

        so.RecalculateTotal();
        db.SalesOrders.Add(so);
        await db.SaveChangesAsync(ct);

        return await GetSalesOrderAsync(so.Id, ct);
    }

    public async Task<SalesOrderDto> GetSalesOrderAsync(Guid id, CancellationToken ct = default)
    {
        var so = await db.SalesOrders
            .AsNoTracking()
            .Include(s => s.Customer)
            .Include(s => s.Warehouse)
            .Include(s => s.Invoice)
            .Include(s => s.Lines)
            .ThenInclude(l => l.Product)
            .FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw new NotFoundException(nameof(SalesOrder), id);

        return MapSalesOrder(so);
    }

    public async Task<PagedResult<SalesOrderDto>> ListSalesOrdersAsync(
        PagedQuery query,
        SalesOrderStatus? status = null,
        CancellationToken ct = default)
    {
        var q = db.SalesOrders
            .AsNoTracking()
            .Include(s => s.Customer)
            .Include(s => s.Warehouse)
            .Include(s => s.Invoice)
            .Include(s => s.Lines)
            .ThenInclude(l => l.Product)
            .AsQueryable();

        if (status.HasValue)
        {
            q = q.Where(s => s.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(s => s.OrderNumber.ToLower().Contains(term) || s.Customer.Name.ToLower().Contains(term));
        }

        var paged = await q.OrderByDescending(s => s.OrderDateUtc).ToPagedResultAsync(query, ct);
        return new PagedResult<SalesOrderDto>(
            paged.Items.Select(MapSalesOrder).ToList(),
            paged.TotalCount,
            paged.Page,
            paged.PageSize);
    }

    public async Task<SalesOrderDto> ConfirmSalesOrderAsync(Guid id, CancellationToken ct = default)
    {
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            var so = await db.SalesOrders
                .Include(s => s.Customer)
                .Include(s => s.Lines)
                .FirstOrDefaultAsync(s => s.Id == id, innerCt)
                ?? throw new NotFoundException(nameof(SalesOrder), id);

            if (so.Status != SalesOrderStatus.Draft)
            {
                throw new BusinessRuleException($"Only Draft sales orders can be confirmed. Current status: {so.Status}.");
            }

            if (so.Lines.Count == 0)
            {
                throw new BusinessRuleException("Cannot confirm a sales order with no line items.");
            }

            var openInvoices = await db.Invoices
                .Where(i => i.CustomerId == so.CustomerId && i.Status != InvoiceStatus.Void && i.Status != InvoiceStatus.Paid)
                .Select(i => new { i.TotalAmount, i.AmountPaid })
                .ToListAsync(innerCt);
            var outstandingBalance = openInvoices.Sum(i => i.TotalAmount - i.AmountPaid);

            if (outstandingBalance + so.TotalAmount > so.Customer.CreditLimit)
            {
                throw new BusinessRuleException(
                    $"Customer credit limit ({so.Customer.CreditLimit}) would be exceeded. Outstanding: {outstandingBalance}, Order: {so.TotalAmount}.");
            }

            foreach (var line in so.Lines)
            {
                var stock = await inventoryService.GetOrCreateStockLevelAsync(line.ProductId, so.WarehouseId, innerCt);
                stock.Reserve(line.Quantity);
            }

            so.Status = SalesOrderStatus.Confirmed;
            await db.SaveChangesAsync(innerCt);
        }, ct);

        return await GetSalesOrderAsync(id, ct);
    }

    public async Task<InvoiceDto> FulfillSalesOrderAsync(Guid id, FulfillSalesOrderRequest request, CancellationToken ct = default)
    {
        Guid invoiceId = Guid.Empty;
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            var so = await db.SalesOrders
                .Include(s => s.Lines)
                .ThenInclude(l => l.Product)
                .FirstOrDefaultAsync(s => s.Id == id, innerCt)
                ?? throw new NotFoundException(nameof(SalesOrder), id);

            if (so.Status != SalesOrderStatus.Confirmed)
            {
                throw new BusinessRuleException($"Only Confirmed sales orders can be fulfilled. Current status: {so.Status}.");
            }

            decimal totalCogs = 0m;
            foreach (var line in so.Lines)
            {
                var stock = await inventoryService.GetOrCreateStockLevelAsync(line.ProductId, so.WarehouseId, innerCt);
                stock.DeductReserved(line.Quantity);

                totalCogs += line.Quantity * line.Product.UnitCost;

                db.StockMovements.Add(new StockMovement
                {
                    ProductId = line.ProductId,
                    WarehouseId = so.WarehouseId,
                    MovementType = StockMovementType.Outbound,
                    Quantity = -line.Quantity,
                    ReferenceType = "SalesOrder",
                    ReferenceId = so.Id,
                    Notes = $"Fulfilled {so.OrderNumber}"
                });
            }

            var subTotal = decimal.Round(so.TotalAmount, 2, MidpointRounding.AwayFromZero);
            var taxAmount = decimal.Round(subTotal * (request.TaxRatePercent / 100m), 2, MidpointRounding.AwayFromZero);
            var totalAmount = subTotal + taxAmount;

            var invoice = new Invoice
            {
                InvoiceNumber = $"INV-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}",
                SalesOrderId = so.Id,
                CustomerId = so.CustomerId,
                Status = InvoiceStatus.Issued,
                IssueDateUtc = DateTime.UtcNow,
                DueDateUtc = DateTime.UtcNow.AddDays(request.PaymentDueDays),
                SubTotal = subTotal,
                TaxAmount = taxAmount,
                TotalAmount = totalAmount,
                AmountPaid = 0m
            };

            so.Status = SalesOrderStatus.Fulfilled;
            db.Invoices.Add(invoice);
            invoiceId = invoice.Id;

            if (totalAmount > 0)
            {
                var lines = new List<(string AccountCode, decimal Debit, decimal Credit, string? LineDescription)>
                {
                    (SystemAccountCodes.AccountsReceivable, totalAmount, 0m, $"AR for {invoice.InvoiceNumber}"),
                    (SystemAccountCodes.SalesRevenue, 0m, subTotal, $"Revenue for {so.OrderNumber}")
                };

                if (taxAmount > 0)
                {
                    lines.Add((SystemAccountCodes.TaxPayable, 0m, taxAmount, $"Sales tax for {invoice.InvoiceNumber}"));
                }

                await accountingService.PostSystemJournalAsync(
                    $"Sales invoice {invoice.InvoiceNumber} for {so.OrderNumber}",
                    invoice.InvoiceNumber,
                    lines,
                    innerCt);
            }

            if (totalCogs > 0)
            {
                await accountingService.PostSystemJournalAsync(
                    $"COGS for {so.OrderNumber}",
                    so.OrderNumber,
                    [
                        (SystemAccountCodes.CostOfGoodsSold, totalCogs, 0m, $"COGS ({so.OrderNumber})"),
                        (SystemAccountCodes.InventoryAsset, 0m, totalCogs, $"Inventory relief ({so.OrderNumber})")
                    ],
                    innerCt);
            }

            await db.SaveChangesAsync(innerCt);
        }, ct);

        return await GetInvoiceAsync(invoiceId, ct);
    }

    public async Task<SalesOrderDto> CancelSalesOrderAsync(Guid id, CancellationToken ct = default)
    {
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            var so = await db.SalesOrders
                .Include(s => s.Lines)
                .FirstOrDefaultAsync(s => s.Id == id, innerCt)
                ?? throw new NotFoundException(nameof(SalesOrder), id);

            if (so.Status == SalesOrderStatus.Fulfilled)
            {
                throw new BusinessRuleException("Cannot cancel an already fulfilled sales order.");
            }

            if (so.Status == SalesOrderStatus.Confirmed)
            {
                foreach (var line in so.Lines)
                {
                    var stock = await inventoryService.GetOrCreateStockLevelAsync(line.ProductId, so.WarehouseId, innerCt);
                    stock.ReleaseReservation(line.Quantity);
                }
            }

            so.Status = SalesOrderStatus.Cancelled;
            await db.SaveChangesAsync(innerCt);
        }, ct);

        return await GetSalesOrderAsync(id, ct);
    }

    public async Task<InvoiceDto> GetInvoiceAsync(Guid id, CancellationToken ct = default)
    {
        var inv = await db.Invoices
            .AsNoTracking()
            .Include(i => i.SalesOrder)
            .Include(i => i.Customer)
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.Id == id, ct)
            ?? throw new NotFoundException(nameof(Invoice), id);

        return MapInvoice(inv);
    }

    public async Task<PagedResult<InvoiceDto>> ListInvoicesAsync(
        PagedQuery query,
        InvoiceStatus? status = null,
        CancellationToken ct = default)
    {
        var q = db.Invoices
            .AsNoTracking()
            .Include(i => i.SalesOrder)
            .Include(i => i.Customer)
            .Include(i => i.Payments)
            .AsQueryable();

        if (status.HasValue)
        {
            q = q.Where(i => i.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(i => i.InvoiceNumber.ToLower().Contains(term) || i.Customer.Name.ToLower().Contains(term));
        }

        var paged = await q.OrderByDescending(i => i.IssueDateUtc).ToPagedResultAsync(query, ct);
        return new PagedResult<InvoiceDto>(
            paged.Items.Select(MapInvoice).ToList(),
            paged.TotalCount,
            paged.Page,
            paged.PageSize);
    }

    public async Task<InvoiceDto> RecordPaymentAsync(Guid invoiceId, RecordPaymentRequest request, CancellationToken ct = default)
    {
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            var invoice = await db.Invoices
                .Include(i => i.Payments)
                .FirstOrDefaultAsync(i => i.Id == invoiceId, innerCt)
                ?? throw new NotFoundException(nameof(Invoice), invoiceId);

            invoice.ApplyPayment(request.Amount);

            var payment = new Payment
            {
                InvoiceId = invoice.Id,
                Amount = request.Amount,
                PaymentDateUtc = DateTime.UtcNow,
                Method = request.Method,
                Reference = request.Reference?.Trim()
            };
            db.Payments.Add(payment);

            await accountingService.PostSystemJournalAsync(
                $"Customer payment for {invoice.InvoiceNumber}",
                invoice.InvoiceNumber,
                [
                    (SystemAccountCodes.Cash, request.Amount, 0m, $"Cash received ({invoice.InvoiceNumber})"),
                    (SystemAccountCodes.AccountsReceivable, 0m, request.Amount, $"AR settled ({invoice.InvoiceNumber})")
                ],
                innerCt);

            await db.SaveChangesAsync(innerCt);
        }, ct);

        return await GetInvoiceAsync(invoiceId, ct);
    }

    private static SalesOrderDto MapSalesOrder(SalesOrder so) =>
        new(
            so.Id,
            so.OrderNumber,
            so.CustomerId,
            so.Customer.Name,
            so.WarehouseId,
            so.Warehouse.Code,
            so.Status,
            so.OrderDateUtc,
            so.TotalAmount,
            so.Notes,
            so.Invoice?.Id,
            so.Lines.Select(l => new SalesOrderLineDto(
                l.Id,
                l.ProductId,
                l.Product.Sku,
                l.Product.Name,
                l.Quantity,
                l.UnitPrice,
                l.LineTotal)).ToList());

    private static InvoiceDto MapInvoice(Invoice inv) =>
        new(
            inv.Id,
            inv.InvoiceNumber,
            inv.SalesOrderId,
            inv.SalesOrder.OrderNumber,
            inv.CustomerId,
            inv.Customer.Name,
            inv.Status,
            inv.IssueDateUtc,
            inv.DueDateUtc,
            inv.SubTotal,
            inv.TaxAmount,
            inv.TotalAmount,
            inv.AmountPaid,
            inv.BalanceDue,
            inv.Payments
                .OrderByDescending(p => p.PaymentDateUtc)
                .Select(p => new PaymentDto(p.Id, p.Amount, p.PaymentDateUtc, p.Method, p.Reference))
                .ToList());
}

