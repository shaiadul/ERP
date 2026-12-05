using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Erp.Application.Common;
using Erp.Application.Modules.Accounting;
using Erp.Application.Modules.Hr;
using Erp.Application.Modules.Identity;
using Erp.Application.Modules.Inventory;
using Erp.Application.Modules.Procurement;
using Erp.Application.Modules.Sales;
using Erp.Domain.Common;
using Erp.Domain.Enums;

namespace Erp.IntegrationTests;

public sealed class ErpEndToEndTests : IClassFixture<ErpWebApplicationFactory>
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly ErpWebApplicationFactory _factory;
    private readonly HttpClient _client;

    public ErpEndToEndTests(ErpWebApplicationFactory factory)
    {
        _factory = factory;
        _client = factory.CreateClient();
    }

    [Fact]
    public async Task HealthChecks_LiveAndReady_ReturnOk()
    {
        var live = await _client.GetAsync("/health/live");
        var ready = await _client.GetAsync("/health/ready");

        Assert.Equal(HttpStatusCode.OK, live.StatusCode);
        Assert.Equal(HttpStatusCode.OK, ready.StatusCode);
    }

    [Fact]
    public async Task AuthAndRbac_EnforcesAuthenticationAndRolePolicies()
    {
        var unauth = await _client.GetAsync("/api/v1/inventory/products");
        Assert.Equal(HttpStatusCode.Unauthorized, unauth.StatusCode);

        var adminAuth = await LoginAsync("admin@erp.local", "Admin@12345!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAuth.AccessToken);

        // Refresh token flow
        var refreshRes = await _client.PostAsJsonAsync("/api/v1/auth/refresh",
            new RefreshTokenRequest("admin@erp.local", adminAuth.RefreshToken));
        Assert.Equal(HttpStatusCode.OK, refreshRes.StatusCode);

        // Create SalesManager user
        var registerRes = await _client.PostAsJsonAsync("/api/v1/auth/users",
            new RegisterUserRequest("sales@erp.local", "Sales Manager", "Sales@12345!", [Roles.SalesManager]));
        Assert.Equal(HttpStatusCode.Created, registerRes.StatusCode);

        var salesAuth = await LoginAsync("sales@erp.local", "Sales@12345!");
        using var salesClient = _factory.CreateClient();
        salesClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", salesAuth.AccessToken);

        // SalesManager cannot access Accounting endpoints
        var forbiddenRes = await salesClient.GetAsync("/api/v1/accounting/accounts");
        Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

        // SalesManager can create Customer
        var customerRes = await salesClient.PostAsJsonAsync("/api/v1/sales/customers",
            new CreateCustomerRequest("CUST-RBAC", "RBAC Test Corp", "rbac@cust.local", null, null, 10000m));
        Assert.Equal(HttpStatusCode.Created, customerRes.StatusCode);
    }

    [Fact]
    public async Task Validation_InvalidProduct_Returns400ProblemDetails()
    {
        var adminAuth = await LoginAsync("admin@erp.local", "Admin@12345!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAuth.AccessToken);

        var invalidRes = await _client.PostAsJsonAsync("/api/v1/inventory/products",
            new CreateProductRequest("", "", null, "", "", -5m, -1m, -1m));

        Assert.Equal(HttpStatusCode.BadRequest, invalidRes.StatusCode);
    }

    [Fact]
    public async Task EndToEnd_Procurement_Inventory_Sales_And_Accounting_Flow()
    {
        var adminAuth = await LoginAsync("admin@erp.local", "Admin@12345!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAuth.AccessToken);

        // 1. Warehouse & Product
        var whRes = await _client.PostAsJsonAsync("/api/v1/inventory/warehouses",
            new CreateWarehouseRequest("WH-MAIN", "Main Distribution Center", "Dhaka"));
        whRes.EnsureSuccessStatusCode();
        var warehouse = await whRes.Content.ReadFromJsonAsync<WarehouseDto>(JsonOptions);
        Assert.NotNull(warehouse);

        var prodRes = await _client.PostAsJsonAsync("/api/v1/inventory/products",
            new CreateProductRequest("SKU-LAP-01", "Pro Laptop 16", "Business laptop", "Hardware", "EA", 800m, 1200m, 5m));
        prodRes.EnsureSuccessStatusCode();
        var product = await prodRes.Content.ReadFromJsonAsync<ProductDto>(JsonOptions);
        Assert.NotNull(product);

        // 2. Supplier & PurchaseOrder -> Approve -> Receive
        var supRes = await _client.PostAsJsonAsync("/api/v1/procurement/suppliers",
            new CreateSupplierRequest("SUP-01", "Global Tech Supply", "supply@globaltech.local", "555-0100", "HQ", 30));
        supRes.EnsureSuccessStatusCode();
        var supplier = await supRes.Content.ReadFromJsonAsync<SupplierDto>(JsonOptions);
        Assert.NotNull(supplier);

        var poRes = await _client.PostAsJsonAsync("/api/v1/procurement/purchase-orders",
            new CreatePurchaseOrderRequest(supplier!.Id, warehouse!.Id, DateTime.UtcNow.AddDays(7), "Initial stock",
                [new PurchaseOrderLineRequest(product!.Id, 20m, 800m)]));
        poRes.EnsureSuccessStatusCode();
        var po = await poRes.Content.ReadFromJsonAsync<PurchaseOrderDto>(JsonOptions);
        Assert.NotNull(po);

        var approveRes = await _client.PostAsync($"/api/v1/procurement/purchase-orders/{po!.Id}/approve", null);
        approveRes.EnsureSuccessStatusCode();

        var receiveRes = await _client.PostAsJsonAsync($"/api/v1/procurement/purchase-orders/{po.Id}/receive",
            new ReceivePurchaseOrderRequest([new ReceiveLineRequest(po.Lines[0].Id, 20m)], "Full delivery"));
        receiveRes.EnsureSuccessStatusCode();
        var receivedPo = await receiveRes.Content.ReadFromJsonAsync<PurchaseOrderDto>(JsonOptions);
        Assert.Equal(PurchaseOrderStatus.Received, receivedPo!.Status);

        // 3. Verify StockLevel is 20
        var stockPage = await _client.GetFromJsonAsync<PagedResult<StockLevelDto>>(
            $"/api/v1/inventory/stock?warehouseId={warehouse.Id}", JsonOptions);
        var stockItem = Assert.Single(stockPage!.Items, s => s.ProductId == product.Id);
        Assert.Equal(20m, stockItem.QuantityOnHand);
        Assert.Equal(20m, stockItem.AvailableQuantity);

        // 4. Customer & SalesOrder -> Confirm -> Fulfill -> Payment
        var custRes = await _client.PostAsJsonAsync("/api/v1/sales/customers",
            new CreateCustomerRequest("CUST-E2E", "Acme Retail", "orders@acmeretail.local", "555-0200", "Downtown", 100_000m));
        custRes.EnsureSuccessStatusCode();
        var customer = await custRes.Content.ReadFromJsonAsync<CustomerDto>(JsonOptions);
        Assert.NotNull(customer);

        var soRes = await _client.PostAsJsonAsync("/api/v1/sales/orders",
            new CreateSalesOrderRequest(customer!.Id, warehouse.Id, "Urgent order",
                [new SalesOrderLineRequest(product.Id, 5m)]));
        soRes.EnsureSuccessStatusCode();
        var so = await soRes.Content.ReadFromJsonAsync<SalesOrderDto>(JsonOptions);

        var confirmRes = await _client.PostAsync($"/api/v1/sales/orders/{so!.Id}/confirm", null);
        confirmRes.EnsureSuccessStatusCode();

        // Reserved should be 5, Available 15
        var stockAfterConfirm = await _client.GetFromJsonAsync<PagedResult<StockLevelDto>>(
            $"/api/v1/inventory/stock?warehouseId={warehouse.Id}", JsonOptions);
        var reservedItem = Assert.Single(stockAfterConfirm!.Items, s => s.ProductId == product.Id);
        Assert.Equal(5m, reservedItem.QuantityReserved);
        Assert.Equal(15m, reservedItem.AvailableQuantity);

        var fulfillRes = await _client.PostAsJsonAsync($"/api/v1/sales/orders/{so.Id}/fulfill",
            new FulfillSalesOrderRequest(TaxRatePercent: 10m, PaymentDueDays: 30));
        fulfillRes.EnsureSuccessStatusCode();
        var invoice = await fulfillRes.Content.ReadFromJsonAsync<InvoiceDto>(JsonOptions);
        Assert.NotNull(invoice);
        Assert.Equal(6000m, invoice!.SubTotal);
        Assert.Equal(600m, invoice.TaxAmount);
        Assert.Equal(6600m, invoice.TotalAmount);

        var payRes = await _client.PostAsJsonAsync($"/api/v1/sales/invoices/{invoice.Id}/payments",
            new RecordPaymentRequest(6600m, PaymentMethod.BankTransfer, "WIRE-9981"));
        payRes.EnsureSuccessStatusCode();
        var paidInvoice = await payRes.Content.ReadFromJsonAsync<InvoiceDto>(JsonOptions);
        Assert.Equal(InvoiceStatus.Paid, paidInvoice!.Status);

        // 5. Verify Trial Balance is balanced
        var tb = await _client.GetFromJsonAsync<TrialBalanceDto>("/api/v1/accounting/reports/trial-balance", JsonOptions);
        Assert.NotNull(tb);
        Assert.True(tb!.IsBalanced);
        Assert.True(tb.TotalDebit > 0);
        Assert.Equal(tb.TotalDebit, tb.TotalCredit);
    }

    [Fact]
    public async Task EndToEnd_Hr_And_Payroll_PostsBalancedJournalEntry()
    {
        var adminAuth = await LoginAsync("admin@erp.local", "Admin@12345!");
        _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminAuth.AccessToken);

        var deptRes = await _client.PostAsJsonAsync("/api/v1/hr/departments",
            new CreateDepartmentRequest("ENG", "Engineering", "Software Engineering"));
        deptRes.EnsureSuccessStatusCode();
        var dept = await deptRes.Content.ReadFromJsonAsync<DepartmentDto>(JsonOptions);

        var empRes = await _client.PostAsJsonAsync("/api/v1/hr/employees",
            new CreateEmployeeRequest("EMP-001", "Alice", "Rahman", "alice@erp.local", null, dept!.Id, "Staff Engineer", new DateOnly(2025, 1, 15), 10_000m));
        empRes.EnsureSuccessStatusCode();
        var emp = await empRes.Content.ReadFromJsonAsync<EmployeeDto>(JsonOptions);

        var leaveRes = await _client.PostAsJsonAsync("/api/v1/hr/leave-requests",
            new CreateLeaveRequest(emp!.Id, LeaveType.Annual, new DateOnly(2026, 12, 20), new DateOnly(2026, 12, 22), "Holiday"));
        leaveRes.EnsureSuccessStatusCode();
        var leave = await leaveRes.Content.ReadFromJsonAsync<LeaveRequestDto>(JsonOptions);

        var approveLeaveRes = await _client.PostAsync($"/api/v1/hr/leave-requests/{leave!.Id}/approve", null);
        approveLeaveRes.EnsureSuccessStatusCode();
        var approvedLeave = await approveLeaveRes.Content.ReadFromJsonAsync<LeaveRequestDto>(JsonOptions);
        Assert.Equal(LeaveStatus.Approved, approvedLeave!.Status);

        var payrollRes = await _client.PostAsJsonAsync("/api/v1/hr/payroll-runs",
            new RunPayrollRequest(2026, 12, 15m));
        payrollRes.EnsureSuccessStatusCode();
        var payroll = await payrollRes.Content.ReadFromJsonAsync<PayrollRunDto>(JsonOptions);
        Assert.NotNull(payroll);
        Assert.Equal(10_000m, payroll!.TotalGross);
        Assert.Equal(1_500m, payroll.TotalDeductions);
        Assert.Equal(8_500m, payroll.TotalNet);

        var tb = await _client.GetFromJsonAsync<TrialBalanceDto>("/api/v1/accounting/reports/trial-balance", JsonOptions);
        Assert.True(tb!.IsBalanced);
    }

    private async Task<AuthResponse> LoginAsync(string email, string password)
    {
        var response = await _client.PostAsJsonAsync("/api/v1/auth/login", new LoginRequest(email, password));
        response.EnsureSuccessStatusCode();
        var auth = await response.Content.ReadFromJsonAsync<AuthResponse>(JsonOptions);
        return auth!;
    }
}

