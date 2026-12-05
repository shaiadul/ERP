using Asp.Versioning;
using Erp.Application.Common;
using Erp.Application.Modules.Identity;
using Erp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace dotNetWebApi.Controllers;

[ApiController]
[ApiVersion(1.0)]
[Route("api/v{version:apiVersion}/auth")]
public sealed class AuthController(IAuthService authService) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest request, CancellationToken ct) =>
        Ok(await authService.LoginAsync(request, ct));

    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AuthResponse>> Refresh([FromBody] RefreshTokenRequest request, CancellationToken ct) =>
        Ok(await authService.RefreshAsync(request, ct));

    [HttpPost("users")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType<UserDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<UserDto>> RegisterUser([FromBody] RegisterUserRequest request, CancellationToken ct)
    {
        var user = await authService.RegisterUserAsync(request, ct);
        return CreatedAtAction(nameof(GetCurrentUser), new { }, user);
    }

    [HttpGet("me")]
    [Authorize]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDto>> GetCurrentUser(CancellationToken ct) =>
        Ok(await authService.GetCurrentUserAsync(ct));

    [HttpGet("users")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType<PagedResult<UserDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<UserDto>>> ListUsers([FromQuery] PagedQuery query, CancellationToken ct) =>
        Ok(await authService.ListUsersAsync(query, ct));

    [HttpPut("users/{userId:guid}/roles")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType<UserDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<UserDto>> UpdateUserRoles(Guid userId, [FromBody] UpdateUserRolesRequest request, CancellationToken ct) =>
        Ok(await authService.UpdateUserRolesAsync(userId, request, ct));

    [HttpGet("audit-logs")]
    [Authorize(Roles = Roles.Admin)]
    [ProducesResponseType<PagedResult<AuditLogDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResult<AuditLogDto>>> ListAuditLogs(
        [FromQuery] PagedQuery query,
        [FromQuery] string? entityName,
        CancellationToken ct) =>
        Ok(await authService.ListAuditLogsAsync(query, entityName, ct));
}

