using Erp.Domain.Common;
using Erp.Domain.Enums;

namespace Erp.Domain.Entities.Hr;

public sealed class Department : BaseEntity
{
    public required string Code { get; set; }
    public required string Name { get; set; }
    public string? Description { get; set; }

    public ICollection<Employee> Employees { get; set; } = [];
}

public sealed class Employee : BaseEntity
{
    public required string EmployeeNumber { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
    public required string Email { get; set; }
    public string? Phone { get; set; }
    public Guid DepartmentId { get; set; }
    public Department Department { get; set; } = null!;
    public required string JobTitle { get; set; }
    public DateOnly HireDate { get; set; }
    public decimal BaseSalary { get; set; }
    public EmployeeStatus Status { get; set; } = EmployeeStatus.Active;
    public Guid? UserId { get; set; }

    public ICollection<LeaveRequest> LeaveRequests { get; set; } = [];
    public ICollection<Payslip> Payslips { get; set; } = [];
}

public sealed class LeaveRequest : BaseEntity
{
    public Guid EmployeeId { get; set; }
    public Employee Employee { get; set; } = null!;

    public LeaveType LeaveType { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public string? Reason { get; set; }
    public LeaveStatus Status { get; set; } = LeaveStatus.Pending;
    public string? ReviewedBy { get; set; }
    public DateTime? ReviewedAtUtc { get; set; }

    public void Approve(string reviewer)
    {
        if (Status != LeaveStatus.Pending)
        {
            throw new BusinessRuleException($"Only Pending leave requests can be approved. Current status: {Status}.");
        }

        Status = LeaveStatus.Approved;
        ReviewedBy = reviewer;
        ReviewedAtUtc = DateTime.UtcNow;
    }

    public void Reject(string reviewer)
    {
        if (Status != LeaveStatus.Pending)
        {
            throw new BusinessRuleException($"Only Pending leave requests can be rejected. Current status: {Status}.");
        }

        Status = LeaveStatus.Rejected;
        ReviewedBy = reviewer;
        ReviewedAtUtc = DateTime.UtcNow;
    }
}

public sealed class PayrollRun : BaseEntity
{
    public int PeriodYear { get; set; }
    public int PeriodMonth { get; set; }
    public PayrollStatus Status { get; set; } = PayrollStatus.Draft;
    public DateTime? ProcessedAtUtc { get; set; }
    public decimal TotalGross { get; set; }
    public decimal TotalDeductions { get; set; }
    public decimal TotalNet { get; set; }

    public ICollection<Payslip> Payslips { get; set; } = [];
}

public sealed class Payslip : BaseEntity
{
    public Guid PayrollRunId { get; set; }
    public PayrollRun PayrollRun { get; set; } = null!;

    public Guid EmployeeId { get; set; }
    public Employee Employee { get; set; } = null!;

    public decimal BaseSalary { get; set; }
    public decimal Bonus { get; set; }
    public decimal Deductions { get; set; }
    public decimal NetPay { get; set; }
}

