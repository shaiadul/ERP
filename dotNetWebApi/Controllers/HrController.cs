using Asp.Versioning;
using Erp.Application.Common;
using Erp.Application.Modules.Hr;
using Erp.Domain.Common;
using Erp.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace dotNetWebApi.Controllers;

[ApiController]
[ApiVersion(1.0)]
[Authorize]
[Route("api/v{version:apiVersion}/hr")]
public sealed class HrController(IHrService hrService) : ControllerBase
{
    [HttpPost("departments")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager}")]
    public async Task<ActionResult<DepartmentDto>> CreateDepartment([FromBody] CreateDepartmentRequest request, CancellationToken ct)
    {
        var created = await hrService.CreateDepartmentAsync(request, ct);
        return Created($"/api/v1/hr/departments/{created.Id}", created);
    }

    [HttpGet("departments")]
    public async Task<ActionResult<PagedResult<DepartmentDto>>> ListDepartments([FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await hrService.ListDepartmentsAsync(query, ct));

    [HttpPost("employees")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager}")]
    public async Task<ActionResult<EmployeeDto>> CreateEmployee([FromBody] CreateEmployeeRequest request, CancellationToken ct)
    {
        var created = await hrService.CreateEmployeeAsync(request, ct);
        return Created($"/api/v1/hr/employees/{created.Id}", created);
    }

    [HttpGet("employees")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager},{Roles.FinanceManager}")]
    public async Task<ActionResult<PagedResult<EmployeeDto>>> ListEmployees(
        [FromQuery] PagedQuery query,
        [FromQuery] Guid? departmentId,
        CancellationToken ct) =>
        Ok(await hrService.ListEmployeesAsync(query, departmentId, ct));

    [HttpPost("leave-requests")]
    public async Task<ActionResult<LeaveRequestDto>> SubmitLeaveRequest([FromBody] CreateLeaveRequest request, CancellationToken ct)
    {
        var created = await hrService.SubmitLeaveRequestAsync(request, ct);
        return Created($"/api/v1/hr/leave-requests/{created.Id}", created);
    }

    [HttpPost("leave-requests/{id:guid}/approve")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager}")]
    public async Task<ActionResult<LeaveRequestDto>> ApproveLeaveRequest(Guid id, CancellationToken ct) =>
        Ok(await hrService.ReviewLeaveRequestAsync(id, approve: true, ct));

    [HttpPost("leave-requests/{id:guid}/reject")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager}")]
    public async Task<ActionResult<LeaveRequestDto>> RejectLeaveRequest(Guid id, CancellationToken ct) =>
        Ok(await hrService.ReviewLeaveRequestAsync(id, approve: false, ct));

    [HttpGet("leave-requests")]
    public async Task<ActionResult<PagedResult<LeaveRequestDto>>> ListLeaveRequests(
        [FromQuery] PagedQuery query,
        [FromQuery] LeaveStatus? status,
        CancellationToken ct) =>
        Ok(await hrService.ListLeaveRequestsAsync(query, status, ct));

    [HttpPost("payroll-runs")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager},{Roles.FinanceManager}")]
    public async Task<ActionResult<PayrollRunDto>> ProcessPayroll([FromBody] RunPayrollRequest request, CancellationToken ct)
    {
        var created = await hrService.ProcessPayrollAsync(request, ct);
        return Created($"/api/v1/hr/payroll-runs/{created.Id}", created);
    }

    [HttpGet("payroll-runs")]
    [Authorize(Roles = $"{Roles.Admin},{Roles.HrManager},{Roles.FinanceManager}")]
    public async Task<ActionResult<PagedResult<PayrollRunDto>>> ListPayrollRuns([FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await hrService.ListPayrollRunsAsync(query, ct));
}

