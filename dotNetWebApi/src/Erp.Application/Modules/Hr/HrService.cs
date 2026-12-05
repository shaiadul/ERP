using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Application.Modules.Accounting;
using Erp.Domain.Common;
using Erp.Domain.Entities.Hr;
using Erp.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Modules.Hr;

public sealed record CreateDepartmentRequest(string Code, string Name, string? Description);
public sealed record DepartmentDto(Guid Id, string Code, string Name, string? Description, int EmployeeCount);

public sealed record CreateEmployeeRequest(
    string EmployeeNumber,
    string FirstName,
    string LastName,
    string Email,
    string? Phone,
    Guid DepartmentId,
    string JobTitle,
    DateOnly HireDate,
    decimal BaseSalary,
    Guid? UserId = null);

public sealed record EmployeeDto(
    Guid Id,
    string EmployeeNumber,
    string FirstName,
    string LastName,
    string Email,
    string? Phone,
    Guid DepartmentId,
    string DepartmentName,
    string JobTitle,
    DateOnly HireDate,
    decimal BaseSalary,
    EmployeeStatus Status);

public sealed record CreateLeaveRequest(Guid EmployeeId, LeaveType LeaveType, DateOnly StartDate, DateOnly EndDate, string? Reason);
public sealed record LeaveRequestDto(
    Guid Id,
    Guid EmployeeId,
    string EmployeeName,
    LeaveType LeaveType,
    DateOnly StartDate,
    DateOnly EndDate,
    string? Reason,
    LeaveStatus Status,
    string? ReviewedBy,
    DateTime? ReviewedAtUtc);

public sealed record RunPayrollRequest(int PeriodYear, int PeriodMonth, decimal DefaultTaxDeductionPercent = 15m);
public sealed record PayslipDto(Guid Id, Guid EmployeeId, string EmployeeNumber, string EmployeeName, decimal BaseSalary, decimal Bonus, decimal Deductions, decimal NetPay);
public sealed record PayrollRunDto(
    Guid Id,
    int PeriodYear,
    int PeriodMonth,
    PayrollStatus Status,
    DateTime? ProcessedAtUtc,
    decimal TotalGross,
    decimal TotalDeductions,
    decimal TotalNet,
    IReadOnlyList<PayslipDto> Payslips);

public sealed class CreateDepartmentValidator : AbstractValidator<CreateDepartmentRequest>
{
    public CreateDepartmentValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(20);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
    }
}

public sealed class CreateEmployeeValidator : AbstractValidator<CreateEmployeeRequest>
{
    public CreateEmployeeValidator()
    {
        RuleFor(x => x.EmployeeNumber).NotEmpty().MaximumLength(30);
        RuleFor(x => x.FirstName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.LastName).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.DepartmentId).NotEmpty();
        RuleFor(x => x.JobTitle).NotEmpty().MaximumLength(150);
        RuleFor(x => x.BaseSalary).GreaterThan(0);
    }
}

public sealed class CreateLeaveRequestValidator : AbstractValidator<CreateLeaveRequest>
{
    public CreateLeaveRequestValidator()
    {
        RuleFor(x => x.EmployeeId).NotEmpty();
        RuleFor(x => x.LeaveType).IsInEnum();
        RuleFor(x => x.EndDate).GreaterThanOrEqualTo(x => x.StartDate);
    }
}

public sealed class RunPayrollValidator : AbstractValidator<RunPayrollRequest>
{
    public RunPayrollValidator()
    {
        RuleFor(x => x.PeriodYear).InclusiveBetween(2000, 2100);
        RuleFor(x => x.PeriodMonth).InclusiveBetween(1, 12);
        RuleFor(x => x.DefaultTaxDeductionPercent).InclusiveBetween(0m, 60m);
    }
}

public interface IHrService
{
    Task<DepartmentDto> CreateDepartmentAsync(CreateDepartmentRequest request, CancellationToken ct = default);
    Task<PagedResult<DepartmentDto>> ListDepartmentsAsync(PagedQuery query, CancellationToken ct = default);
    Task<EmployeeDto> CreateEmployeeAsync(CreateEmployeeRequest request, CancellationToken ct = default);
    Task<PagedResult<EmployeeDto>> ListEmployeesAsync(PagedQuery query, Guid? departmentId = null, CancellationToken ct = default);
    Task<LeaveRequestDto> SubmitLeaveRequestAsync(CreateLeaveRequest request, CancellationToken ct = default);
    Task<LeaveRequestDto> ReviewLeaveRequestAsync(Guid leaveRequestId, bool approve, CancellationToken ct = default);
    Task<PagedResult<LeaveRequestDto>> ListLeaveRequestsAsync(PagedQuery query, LeaveStatus? status = null, CancellationToken ct = default);
    Task<PayrollRunDto> ProcessPayrollAsync(RunPayrollRequest request, CancellationToken ct = default);
    Task<PagedResult<PayrollRunDto>> ListPayrollRunsAsync(PagedQuery query, CancellationToken ct = default);
}

public sealed class HrService(
    IApplicationDbContext db,
    IAccountingService accountingService,
    ICurrentUserService currentUser) : IHrService
{
    public async Task<DepartmentDto> CreateDepartmentAsync(CreateDepartmentRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Departments.AnyAsync(d => d.Code == code, ct))
        {
            throw new ConflictException($"Department with code '{code}' already exists.");
        }

        var department = new Department
        {
            Code = code,
            Name = request.Name.Trim(),
            Description = request.Description?.Trim()
        };

        db.Departments.Add(department);
        await db.SaveChangesAsync(ct);

        return new DepartmentDto(department.Id, department.Code, department.Name, department.Description, 0);
    }

    public async Task<PagedResult<DepartmentDto>> ListDepartmentsAsync(PagedQuery query, CancellationToken ct = default)
    {
        var q = db.Departments.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(d => d.Code.ToLower().Contains(term) || d.Name.ToLower().Contains(term));
        }

        return await q
            .OrderBy(d => d.Code)
            .Select(d => new DepartmentDto(d.Id, d.Code, d.Name, d.Description, d.Employees.Count))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<EmployeeDto> CreateEmployeeAsync(CreateEmployeeRequest request, CancellationToken ct = default)
    {
        var empNumber = request.EmployeeNumber.Trim().ToUpperInvariant();
        var email = request.Email.Trim().ToLowerInvariant();

        if (await db.Employees.AnyAsync(e => e.EmployeeNumber == empNumber || e.Email == email, ct))
        {
            throw new ConflictException($"An employee with number '{empNumber}' or email '{email}' already exists.");
        }

        var department = await db.Departments.FirstOrDefaultAsync(d => d.Id == request.DepartmentId, ct)
            ?? throw new NotFoundException(nameof(Department), request.DepartmentId);

        var employee = new Employee
        {
            EmployeeNumber = empNumber,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = email,
            Phone = request.Phone?.Trim(),
            DepartmentId = department.Id,
            JobTitle = request.JobTitle.Trim(),
            HireDate = request.HireDate,
            BaseSalary = request.BaseSalary,
            Status = EmployeeStatus.Active,
            UserId = request.UserId
        };

        db.Employees.Add(employee);
        await db.SaveChangesAsync(ct);

        return new EmployeeDto(
            employee.Id,
            employee.EmployeeNumber,
            employee.FirstName,
            employee.LastName,
            employee.Email,
            employee.Phone,
            department.Id,
            department.Name,
            employee.JobTitle,
            employee.HireDate,
            employee.BaseSalary,
            employee.Status);
    }

    public async Task<PagedResult<EmployeeDto>> ListEmployeesAsync(
        PagedQuery query,
        Guid? departmentId = null,
        CancellationToken ct = default)
    {
        var q = db.Employees.AsNoTracking().AsQueryable();
        if (departmentId.HasValue)
        {
            q = q.Where(e => e.DepartmentId == departmentId.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(e =>
                e.EmployeeNumber.ToLower().Contains(term) ||
                e.FirstName.ToLower().Contains(term) ||
                e.LastName.ToLower().Contains(term) ||
                e.Email.ToLower().Contains(term));
        }

        return await q
            .OrderBy(e => e.EmployeeNumber)
            .Select(e => new EmployeeDto(
                e.Id,
                e.EmployeeNumber,
                e.FirstName,
                e.LastName,
                e.Email,
                e.Phone,
                e.DepartmentId,
                e.Department.Name,
                e.JobTitle,
                e.HireDate,
                e.BaseSalary,
                e.Status))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<LeaveRequestDto> SubmitLeaveRequestAsync(CreateLeaveRequest request, CancellationToken ct = default)
    {
        var employee = await db.Employees.FirstOrDefaultAsync(e => e.Id == request.EmployeeId, ct)
            ?? throw new NotFoundException(nameof(Employee), request.EmployeeId);

        if (employee.Status == EmployeeStatus.Terminated)
        {
            throw new BusinessRuleException("Terminated employees cannot submit leave requests.");
        }

        var leave = new LeaveRequest
        {
            EmployeeId = employee.Id,
            LeaveType = request.LeaveType,
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            Reason = request.Reason?.Trim(),
            Status = LeaveStatus.Pending
        };

        db.LeaveRequests.Add(leave);
        await db.SaveChangesAsync(ct);

        return new LeaveRequestDto(
            leave.Id,
            employee.Id,
            $"{employee.FirstName} {employee.LastName}",
            leave.LeaveType,
            leave.StartDate,
            leave.EndDate,
            leave.Reason,
            leave.Status,
            leave.ReviewedBy,
            leave.ReviewedAtUtc);
    }

    public async Task<LeaveRequestDto> ReviewLeaveRequestAsync(Guid leaveRequestId, bool approve, CancellationToken ct = default)
    {
        var leave = await db.LeaveRequests
            .Include(l => l.Employee)
            .FirstOrDefaultAsync(l => l.Id == leaveRequestId, ct)
            ?? throw new NotFoundException(nameof(LeaveRequest), leaveRequestId);

        var reviewer = currentUser.Email ?? "system";
        if (approve)
        {
            leave.Approve(reviewer);
        }
        else
        {
            leave.Reject(reviewer);
        }

        await db.SaveChangesAsync(ct);

        return new LeaveRequestDto(
            leave.Id,
            leave.EmployeeId,
            $"{leave.Employee.FirstName} {leave.Employee.LastName}",
            leave.LeaveType,
            leave.StartDate,
            leave.EndDate,
            leave.Reason,
            leave.Status,
            leave.ReviewedBy,
            leave.ReviewedAtUtc);
    }

    public async Task<PagedResult<LeaveRequestDto>> ListLeaveRequestsAsync(
        PagedQuery query,
        LeaveStatus? status = null,
        CancellationToken ct = default)
    {
        var q = db.LeaveRequests.AsNoTracking().AsQueryable();
        if (status.HasValue)
        {
            q = q.Where(l => l.Status == status.Value);
        }

        return await q
            .OrderByDescending(l => l.CreatedAtUtc)
            .Select(l => new LeaveRequestDto(
                l.Id,
                l.EmployeeId,
                l.Employee.FirstName + " " + l.Employee.LastName,
                l.LeaveType,
                l.StartDate,
                l.EndDate,
                l.Reason,
                l.Status,
                l.ReviewedBy,
                l.ReviewedAtUtc))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<PayrollRunDto> ProcessPayrollAsync(RunPayrollRequest request, CancellationToken ct = default)
    {
        Guid runId = Guid.Empty;
        await db.ExecuteInTransactionAsync(async innerCt =>
        {
            if (await db.PayrollRuns.AnyAsync(p => p.PeriodYear == request.PeriodYear && p.PeriodMonth == request.PeriodMonth, innerCt))
            {
                throw new ConflictException($"Payroll for {request.PeriodYear}-{request.PeriodMonth:D2} has already been processed.");
            }

            var activeEmployees = await db.Employees
                .Where(e => e.Status == EmployeeStatus.Active)
                .OrderBy(e => e.EmployeeNumber)
                .ToListAsync(innerCt);

            if (activeEmployees.Count == 0)
            {
                throw new BusinessRuleException("No active employees found to process payroll.");
            }

            var run = new PayrollRun
            {
                PeriodYear = request.PeriodYear,
                PeriodMonth = request.PeriodMonth,
                Status = PayrollStatus.Processed,
                ProcessedAtUtc = DateTime.UtcNow
            };

            foreach (var emp in activeEmployees)
            {
                var gross = decimal.Round(emp.BaseSalary, 2, MidpointRounding.AwayFromZero);
                var deductions = decimal.Round(gross * (request.DefaultTaxDeductionPercent / 100m), 2, MidpointRounding.AwayFromZero);
                var net = gross - deductions;

                run.Payslips.Add(new Payslip
                {
                    EmployeeId = emp.Id,
                    BaseSalary = gross,
                    Bonus = 0m,
                    Deductions = deductions,
                    NetPay = net
                });
            }

            run.TotalGross = run.Payslips.Sum(p => p.BaseSalary + p.Bonus);
            run.TotalDeductions = run.Payslips.Sum(p => p.Deductions);
            run.TotalNet = run.Payslips.Sum(p => p.NetPay);

            db.PayrollRuns.Add(run);
            runId = run.Id;

            if (run.TotalGross > 0)
            {
                var lines = new List<(string AccountCode, decimal Debit, decimal Credit, string? LineDescription)>
                {
                    (SystemAccountCodes.SalariesExpense, run.TotalGross, 0m, $"Gross salaries {request.PeriodYear}-{request.PeriodMonth:D2}"),
                    (SystemAccountCodes.PayrollPayable, 0m, run.TotalNet, $"Net payroll payable {request.PeriodYear}-{request.PeriodMonth:D2}")
                };

                if (run.TotalDeductions > 0)
                {
                    lines.Add((SystemAccountCodes.TaxPayable, 0m, run.TotalDeductions, $"Payroll tax withholdings {request.PeriodYear}-{request.PeriodMonth:D2}"));
                }

                await accountingService.PostSystemJournalAsync(
                    $"Monthly payroll run {request.PeriodYear}-{request.PeriodMonth:D2}",
                    $"PAY-{request.PeriodYear}{request.PeriodMonth:D2}",
                    lines,
                    innerCt);
            }

            await db.SaveChangesAsync(innerCt);
        }, ct);

        var savedRun = await db.PayrollRuns
            .AsNoTracking()
            .Include(r => r.Payslips)
            .ThenInclude(p => p.Employee)
            .FirstAsync(r => r.Id == runId, ct);

        return MapPayrollRun(savedRun);
    }

    public async Task<PagedResult<PayrollRunDto>> ListPayrollRunsAsync(PagedQuery query, CancellationToken ct = default)
    {
        var paged = await db.PayrollRuns
            .AsNoTracking()
            .Include(r => r.Payslips)
            .ThenInclude(p => p.Employee)
            .OrderByDescending(r => r.PeriodYear)
            .ThenByDescending(r => r.PeriodMonth)
            .ToPagedResultAsync(query, ct);

        return new PagedResult<PayrollRunDto>(
            paged.Items.Select(MapPayrollRun).ToList(),
            paged.TotalCount,
            paged.Page,
            paged.PageSize);
    }

    private static PayrollRunDto MapPayrollRun(PayrollRun run) =>
        new(
            run.Id,
            run.PeriodYear,
            run.PeriodMonth,
            run.Status,
            run.ProcessedAtUtc,
            run.TotalGross,
            run.TotalDeductions,
            run.TotalNet,
            run.Payslips.Select(p => new PayslipDto(
                p.Id,
                p.EmployeeId,
                p.Employee.EmployeeNumber,
                $"{p.Employee.FirstName} {p.Employee.LastName}",
                p.BaseSalary,
                p.Bonus,
                p.Deductions,
                p.NetPay)).ToList());
}

