using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Domain.Common;
using Erp.Domain.Entities.Identity;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Modules.Identity;

public sealed record LoginRequest(string Email, string Password);
public sealed record RefreshTokenRequest(string Email, string RefreshToken);
public sealed record RegisterUserRequest(string Email, string FullName, string Password, IReadOnlyList<string> Roles);
public sealed record UpdateUserRolesRequest(IReadOnlyList<string> Roles, bool IsActive = true);

public sealed record AuthResponse(
    string AccessToken,
    DateTime ExpiresAtUtc,
    string RefreshToken,
    UserDto User);

public sealed record UserDto(
    Guid Id,
    string Email,
    string FullName,
    bool IsActive,
    IReadOnlyList<string> Roles,
    DateTime CreatedAtUtc);

public sealed record AuditLogDto(
    Guid Id,
    string? UserId,
    string? UserEmail,
    string Action,
    string EntityName,
    string EntityId,
    string? ChangesJson,
    DateTime TimestampUtc);

public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Password).NotEmpty();
    }
}

public sealed class RegisterUserRequestValidator : AbstractValidator<RegisterUserRequest>
{
    public RegisterUserRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(256);
        RuleFor(x => x.FullName).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8).MaximumLength(128);
        RuleFor(x => x.Roles).NotEmpty().Must(r => r.All(role => Roles.All.Contains(role)))
            .WithMessage($"Roles must be valid ERP roles: {string.Join(", ", Roles.All)}");
    }
}

public sealed class UpdateUserRolesRequestValidator : AbstractValidator<UpdateUserRolesRequest>
{
    public UpdateUserRolesRequestValidator()
    {
        RuleFor(x => x.Roles).NotEmpty().Must(r => r.All(role => Roles.All.Contains(role)))
            .WithMessage($"Roles must be valid ERP roles: {string.Join(", ", Roles.All)}");
    }
}

public interface IAuthService
{
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default);
    Task<AuthResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken ct = default);
    Task<UserDto> RegisterUserAsync(RegisterUserRequest request, CancellationToken ct = default);
    Task<UserDto> GetCurrentUserAsync(CancellationToken ct = default);
    Task<PagedResult<UserDto>> ListUsersAsync(PagedQuery query, CancellationToken ct = default);
    Task<UserDto> UpdateUserRolesAsync(Guid userId, UpdateUserRolesRequest request, CancellationToken ct = default);
    Task<PagedResult<AuditLogDto>> ListAuditLogsAsync(PagedQuery query, string? entityName = null, CancellationToken ct = default);
}

public sealed class AuthService(
    IApplicationDbContext db,
    IPasswordHasher passwordHasher,
    IJwtTokenService jwtTokenService,
    ICurrentUserService currentUser) : IAuthService
{
    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (user is null || !user.IsActive || !passwordHasher.Verify(request.Password, user.PasswordHash))
        {
            throw new ForbiddenException("Invalid email or password.");
        }

        return await IssueTokensAsync(user, ct);
    }

    public async Task<AuthResponse> RefreshAsync(RefreshTokenRequest request, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await db.Users
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, ct);

        if (user is null || !user.IsActive || user.RefreshTokenHash is null ||
            user.RefreshTokenExpiresAtUtc is null || user.RefreshTokenExpiresAtUtc < DateTime.UtcNow)
        {
            throw new ForbiddenException("Refresh token is invalid or expired.");
        }

        var incomingHash = jwtTokenService.HashRefreshToken(request.RefreshToken);
        if (!string.Equals(user.RefreshTokenHash, incomingHash, StringComparison.Ordinal))
        {
            throw new ForbiddenException("Refresh token is invalid or expired.");
        }

        return await IssueTokensAsync(user, ct);
    }

    public async Task<UserDto> RegisterUserAsync(RegisterUserRequest request, CancellationToken ct = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == normalizedEmail, ct))
        {
            throw new ConflictException($"A user with email '{normalizedEmail}' already exists.");
        }

        var requestedRoleNames = request.Roles.Distinct(StringComparer.Ordinal).ToList();
        var roles = await db.Roles
            .Where(r => requestedRoleNames.Contains(r.Name))
            .ToListAsync(ct);

        if (roles.Count != requestedRoleNames.Count)
        {
            throw new BusinessRuleException("One or more specified roles do not exist.");
        }

        var user = new User
        {
            Email = normalizedEmail,
            FullName = request.FullName.Trim(),
            PasswordHash = passwordHasher.Hash(request.Password),
            IsActive = true
        };

        foreach (var role in roles)
        {
            user.UserRoles.Add(new UserRole { User = user, Role = role });
        }

        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        return MapUser(user, roles.Select(r => r.Name).ToList());
    }

    public async Task<UserDto> GetCurrentUserAsync(CancellationToken ct = default)
    {
        if (!Guid.TryParse(currentUser.UserId, out var userId))
        {
            throw new ForbiddenException("Authenticated user context is missing.");
        }

        var user = await db.Users
            .AsNoTracking()
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException(nameof(User), userId);

        return MapUser(user, user.UserRoles.Select(ur => ur.Role.Name).ToList());
    }

    public async Task<PagedResult<UserDto>> ListUsersAsync(PagedQuery query, CancellationToken ct = default)
    {
        var usersQuery = db.Users
            .AsNoTracking()
            .Include(u => u.UserRoles)
            .ThenInclude(ur => ur.Role)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            usersQuery = usersQuery.Where(u =>
                u.Email.ToLower().Contains(term) ||
                u.FullName.ToLower().Contains(term));
        }

        var paged = await usersQuery
            .OrderBy(u => u.Email)
            .ToPagedResultAsync(query, ct);

        return new PagedResult<UserDto>(
            paged.Items.Select(u => MapUser(u, u.UserRoles.Select(ur => ur.Role.Name).ToList())).ToList(),
            paged.TotalCount,
            paged.Page,
            paged.PageSize);
    }

    public async Task<UserDto> UpdateUserRolesAsync(Guid userId, UpdateUserRolesRequest request, CancellationToken ct = default)
    {
        var user = await db.Users
            .Include(u => u.UserRoles)
            .FirstOrDefaultAsync(u => u.Id == userId, ct)
            ?? throw new NotFoundException(nameof(User), userId);

        var requestedRoleNames = request.Roles.Distinct(StringComparer.Ordinal).ToList();
        var roles = await db.Roles.Where(r => requestedRoleNames.Contains(r.Name)).ToListAsync(ct);
        if (roles.Count != requestedRoleNames.Count)
        {
            throw new BusinessRuleException("One or more specified roles do not exist.");
        }

        user.UserRoles.Clear();
        foreach (var role in roles)
        {
            user.UserRoles.Add(new UserRole { UserId = user.Id, RoleId = role.Id });
        }

        user.IsActive = request.IsActive;
        await db.SaveChangesAsync(ct);

        return MapUser(user, roles.Select(r => r.Name).ToList());
    }

    public async Task<PagedResult<AuditLogDto>> ListAuditLogsAsync(
        PagedQuery query,
        string? entityName = null,
        CancellationToken ct = default)
    {
        var auditQuery = db.AuditLogs.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(entityName))
        {
            auditQuery = auditQuery.Where(a => a.EntityName == entityName.Trim());
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            auditQuery = auditQuery.Where(a =>
                (a.UserEmail != null && a.UserEmail.ToLower().Contains(term)) ||
                a.EntityName.ToLower().Contains(term) ||
                a.Action.ToLower().Contains(term));
        }

        return await auditQuery
            .OrderByDescending(a => a.TimestampUtc)
            .Select(a => new AuditLogDto(
                a.Id,
                a.UserId,
                a.UserEmail,
                a.Action,
                a.EntityName,
                a.EntityId,
                a.ChangesJson,
                a.TimestampUtc))
            .ToPagedResultAsync(query, ct);
    }

    private async Task<AuthResponse> IssueTokensAsync(User user, CancellationToken ct)
    {
        var roles = user.UserRoles.Select(ur => ur.Role.Name).Distinct().ToList();
        var (accessToken, expiresAtUtc) = jwtTokenService.GenerateAccessToken(user, roles);
        var refreshToken = jwtTokenService.GenerateRefreshToken();

        user.RefreshTokenHash = jwtTokenService.HashRefreshToken(refreshToken);
        user.RefreshTokenExpiresAtUtc = DateTime.UtcNow.AddDays(7);
        await db.SaveChangesAsync(ct);

        return new AuthResponse(accessToken, expiresAtUtc, refreshToken, MapUser(user, roles));
    }

    private static UserDto MapUser(User user, IReadOnlyList<string> roles) =>
        new(user.Id, user.Email, user.FullName, user.IsActive, roles, user.CreatedAtUtc);
}

