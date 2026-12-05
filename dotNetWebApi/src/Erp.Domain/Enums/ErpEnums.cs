namespace Erp.Domain.Enums;

public enum StockMovementType
{
    Inbound = 1,
    Outbound = 2,
    Adjustment = 3,
    TransferIn = 4,
    TransferOut = 5
}

public enum PurchaseOrderStatus
{
    Draft = 1,
    Approved = 2,
    PartiallyReceived = 3,
    Received = 4,
    Cancelled = 5
}

public enum SalesOrderStatus
{
    Draft = 1,
    Confirmed = 2,
    Fulfilled = 3,
    Cancelled = 4
}

public enum InvoiceStatus
{
    Issued = 1,
    PartiallyPaid = 2,
    Paid = 3,
    Overdue = 4,
    Void = 5
}

public enum PaymentMethod
{
    BankTransfer = 1,
    Card = 2,
    Cash = 3
}

public enum AccountType
{
    Asset = 1,
    Liability = 2,
    Equity = 3,
    Revenue = 4,
    Expense = 5
}

public enum JournalEntryStatus
{
    Draft = 1,
    Posted = 2,
    Reversed = 3
}

public enum EmployeeStatus
{
    Active = 1,
    OnLeave = 2,
    Terminated = 3
}

public enum LeaveType
{
    Annual = 1,
    Sick = 2,
    Unpaid = 3
}

public enum LeaveStatus
{
    Pending = 1,
    Approved = 2,
    Rejected = 3
}

public enum PayrollStatus
{
    Draft = 1,
    Processed = 2
}

