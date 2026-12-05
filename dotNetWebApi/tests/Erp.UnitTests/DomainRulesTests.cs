using Erp.Domain.Common;
using Erp.Domain.Entities.Accounting;
using Erp.Domain.Entities.Hr;
using Erp.Domain.Entities.Inventory;
using Erp.Domain.Entities.Procurement;
using Erp.Domain.Entities.Sales;
using Erp.Domain.Enums;

namespace Erp.UnitTests;

public sealed class DomainRulesTests
{
    [Fact]
    public void StockLevel_Reserve_And_Deduct_EnforcesAvailableQuantity()
    {
        var stock = new StockLevel
        {
            ProductId = Guid.NewGuid(),
            WarehouseId = Guid.NewGuid(),
            QuantityOnHand = 20m,
            QuantityReserved = 5m
        };

        Assert.Equal(15m, stock.AvailableQuantity);

        stock.Reserve(10m);
        Assert.Equal(15m, stock.QuantityReserved);
        Assert.Equal(5m, stock.AvailableQuantity);

        Assert.Throws<BusinessRuleException>(() => stock.Reserve(6m));

        stock.DeductReserved(10m);
        Assert.Equal(10m, stock.QuantityOnHand);
        Assert.Equal(5m, stock.QuantityReserved);
    }

    [Fact]
    public void StockLevel_Adjust_CannotGoNegativeOrBelowReserved()
    {
        var stock = new StockLevel
        {
            ProductId = Guid.NewGuid(),
            WarehouseId = Guid.NewGuid(),
            QuantityOnHand = 10m,
            QuantityReserved = 4m
        };

        Assert.Throws<BusinessRuleException>(() => stock.Adjust(-7m));
        Assert.Throws<BusinessRuleException>(() => stock.Adjust(-11m));

        stock.Adjust(-6m);
        Assert.Equal(4m, stock.QuantityOnHand);
        Assert.Equal(0m, stock.AvailableQuantity);
    }

    [Fact]
    public void JournalEntry_Post_EnforcesDoubleEntryBalance()
    {
        var cashId = Guid.NewGuid();
        var revId = Guid.NewGuid();

        var unbalanced = new JournalEntry
        {
            EntryNumber = "JE-001",
            Description = "Unbalanced",
            Lines =
            [
                new JournalEntryLine { AccountId = cashId, Debit = 100m, Credit = 0m },
                new JournalEntryLine { AccountId = revId, Debit = 0m, Credit = 90m }
            ]
        };

        Assert.Throws<BusinessRuleException>(() => unbalanced.Post());

        var balanced = new JournalEntry
        {
            EntryNumber = "JE-002",
            Description = "Balanced",
            Lines =
            [
                new JournalEntryLine { AccountId = cashId, Debit = 100m, Credit = 0m },
                new JournalEntryLine { AccountId = revId, Debit = 0m, Credit = 100m }
            ]
        };

        balanced.Post();
        Assert.Equal(JournalEntryStatus.Posted, balanced.Status);
        Assert.Throws<BusinessRuleException>(() => balanced.Post());
    }

    [Fact]
    public void Invoice_ApplyPayment_TransitionsStatusAndRejectsOverpayment()
    {
        var invoice = new Invoice
        {
            InvoiceNumber = "INV-001",
            SalesOrderId = Guid.NewGuid(),
            CustomerId = Guid.NewGuid(),
            SubTotal = 100m,
            TaxAmount = 10m,
            TotalAmount = 110m
        };

        Assert.Throws<BusinessRuleException>(() => invoice.ApplyPayment(120m));

        invoice.ApplyPayment(50m);
        Assert.Equal(InvoiceStatus.PartiallyPaid, invoice.Status);
        Assert.Equal(60m, invoice.BalanceDue);

        invoice.ApplyPayment(60m);
        Assert.Equal(InvoiceStatus.Paid, invoice.Status);
        Assert.Equal(0m, invoice.BalanceDue);
    }

    [Fact]
    public void PurchaseOrder_ApproveAndCancel_EnforceStateMachine()
    {
        var po = new PurchaseOrder
        {
            OrderNumber = "PO-001",
            SupplierId = Guid.NewGuid(),
            WarehouseId = Guid.NewGuid()
        };

        Assert.Throws<BusinessRuleException>(() => po.Approve());

        po.Lines.Add(new PurchaseOrderLine
        {
            ProductId = Guid.NewGuid(),
            QuantityOrdered = 5m,
            UnitCost = 10m
        });
        po.RecalculateTotal();
        Assert.Equal(50m, po.TotalAmount);

        po.Approve();
        Assert.Equal(PurchaseOrderStatus.Approved, po.Status);

        po.Status = PurchaseOrderStatus.PartiallyReceived;
        Assert.Throws<BusinessRuleException>(() => po.Cancel());
    }

    [Fact]
    public void LeaveRequest_Approve_CannotReviewTwice()
    {
        var leave = new LeaveRequest
        {
            EmployeeId = Guid.NewGuid(),
            LeaveType = LeaveType.Annual,
            StartDate = new DateOnly(2026, 12, 10),
            EndDate = new DateOnly(2026, 12, 12)
        };

        leave.Approve("hr@erp.local");
        Assert.Equal(LeaveStatus.Approved, leave.Status);
        Assert.Throws<BusinessRuleException>(() => leave.Reject("hr@erp.local"));
    }
}

