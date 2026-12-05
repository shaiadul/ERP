namespace Erp.Domain.Common;

public static class Roles
{
    public const string Admin = "Admin";
    public const string FinanceManager = "FinanceManager";
    public const string InventoryManager = "InventoryManager";
    public const string SalesManager = "SalesManager";
    public const string ProcurementManager = "ProcurementManager";
    public const string HrManager = "HrManager";
    public const string Employee = "Employee";

    public static readonly IReadOnlyList<string> All =
    [
        Admin,
        FinanceManager,
        InventoryManager,
        SalesManager,
        ProcurementManager,
        HrManager,
        Employee
    ];
}

