using Erp.Application.Abstractions;
using Erp.Application.Common;
using Erp.Domain.Common;
using Erp.Domain.Entities.Accounting;
using Erp.Domain.Enums;
using FluentValidation;
using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Modules.Accounting;

public sealed record CreateAccountRequest(string Code, string Name, AccountType Type, string? Description);
public sealed record AccountDto(Guid Id, string Code, string Name, AccountType Type, string? Description, bool IsActive, bool IsSystemAccount);

public sealed record JournalLineRequest(Guid AccountId, decimal Debit, decimal Credit, string? Description);
public sealed record CreateJournalEntryRequest(DateTime EntryDateUtc, string Description, string? Reference, IReadOnlyList<JournalLineRequest> Lines, bool PostImmediately = false);

public sealed record JournalLineDto(Guid Id, Guid AccountId, string AccountCode, string AccountName, decimal Debit, decimal Credit, string? Description);
public sealed record JournalEntryDto(
    Guid Id,
    string EntryNumber,
    DateTime EntryDateUtc,
    string Description,
    string? Reference,
    JournalEntryStatus Status,
    decimal TotalDebit,
    decimal TotalCredit,
    IReadOnlyList<JournalLineDto> Lines);

public sealed record TrialBalanceRowDto(
    Guid AccountId,
    string AccountCode,
    string AccountName,
    AccountType Type,
    decimal TotalDebit,
    decimal TotalCredit,
    decimal NetBalance);

public sealed record TrialBalanceDto(
    DateTime AsOfUtc,
    decimal TotalDebit,
    decimal TotalCredit,
    bool IsBalanced,
    IReadOnlyList<TrialBalanceRowDto> Rows);

public sealed record FinancialSummaryDto(
    decimal TotalAssets,
    decimal TotalLiabilities,
    decimal TotalEquity,
    decimal TotalRevenue,
    decimal TotalExpenses,
    decimal NetIncome);

public sealed class CreateAccountValidator : AbstractValidator<CreateAccountRequest>
{
    public CreateAccountValidator()
    {
        RuleFor(x => x.Code).NotEmpty().MaximumLength(20);
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Type).IsInEnum();
    }
}

public sealed class CreateJournalEntryValidator : AbstractValidator<CreateJournalEntryRequest>
{
    public CreateJournalEntryValidator()
    {
        RuleFor(x => x.Description).NotEmpty().MaximumLength(300);
        RuleFor(x => x.Lines).NotNull().Must(l => l.Count >= 2).WithMessage("At least 2 journal lines are required.");
        RuleForEach(x => x.Lines).ChildRules(line =>
        {
            line.RuleFor(l => l.AccountId).NotEmpty();
            line.RuleFor(l => l.Debit).GreaterThanOrEqualTo(0);
            line.RuleFor(l => l.Credit).GreaterThanOrEqualTo(0);
        });
    }
}

public interface IAccountingService
{
    Task<AccountDto> CreateAccountAsync(CreateAccountRequest request, CancellationToken ct = default);
    Task<PagedResult<AccountDto>> ListAccountsAsync(PagedQuery query, AccountType? type = null, CancellationToken ct = default);
    Task<JournalEntryDto> CreateJournalEntryAsync(CreateJournalEntryRequest request, CancellationToken ct = default);
    Task<JournalEntryDto> PostJournalEntryAsync(Guid journalEntryId, CancellationToken ct = default);
    Task<JournalEntryDto> ReverseJournalEntryAsync(Guid journalEntryId, CancellationToken ct = default);
    Task<PagedResult<JournalEntryDto>> ListJournalEntriesAsync(PagedQuery query, JournalEntryStatus? status = null, CancellationToken ct = default);
    Task<TrialBalanceDto> GetTrialBalanceAsync(CancellationToken ct = default);
    Task<FinancialSummaryDto> GetFinancialSummaryAsync(CancellationToken ct = default);

    /// <summary>
    /// Internal helper used by Procurement, Sales, and HR modules to post automated double-entry journals.
    /// </summary>
    Task<JournalEntry> PostSystemJournalAsync(
        string description,
        string reference,
        IReadOnlyList<(string AccountCode, decimal Debit, decimal Credit, string? LineDescription)> lines,
        CancellationToken ct = default);
}

public sealed class AccountingService(IApplicationDbContext db) : IAccountingService
{
    public async Task<AccountDto> CreateAccountAsync(CreateAccountRequest request, CancellationToken ct = default)
    {
        var code = request.Code.Trim().ToUpperInvariant();
        if (await db.Accounts.AnyAsync(a => a.Code == code, ct))
        {
            throw new ConflictException($"Account with code '{code}' already exists.");
        }

        var account = new Account
        {
            Code = code,
            Name = request.Name.Trim(),
            Type = request.Type,
            Description = request.Description?.Trim(),
            IsActive = true,
            IsSystemAccount = false
        };

        db.Accounts.Add(account);
        await db.SaveChangesAsync(ct);

        return new AccountDto(account.Id, account.Code, account.Name, account.Type, account.Description, account.IsActive, account.IsSystemAccount);
    }

    public async Task<PagedResult<AccountDto>> ListAccountsAsync(PagedQuery query, AccountType? type = null, CancellationToken ct = default)
    {
        var accountsQuery = db.Accounts.AsNoTracking().AsQueryable();

        if (type.HasValue)
        {
            accountsQuery = accountsQuery.Where(a => a.Type == type.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            accountsQuery = accountsQuery.Where(a => a.Code.ToLower().Contains(term) || a.Name.ToLower().Contains(term));
        }

        return await accountsQuery
            .OrderBy(a => a.Code)
            .Select(a => new AccountDto(a.Id, a.Code, a.Name, a.Type, a.Description, a.IsActive, a.IsSystemAccount))
            .ToPagedResultAsync(query, ct);
    }

    public async Task<JournalEntryDto> CreateJournalEntryAsync(CreateJournalEntryRequest request, CancellationToken ct = default)
    {
        var accountIds = request.Lines.Select(l => l.AccountId).Distinct().ToList();
        var accounts = await db.Accounts
            .Where(a => accountIds.Contains(a.Id) && a.IsActive)
            .ToDictionaryAsync(a => a.Id, ct);

        if (accounts.Count != accountIds.Count)
        {
            throw new BusinessRuleException("One or more accounts do not exist or are inactive.");
        }

        var entry = new JournalEntry
        {
            EntryNumber = GenerateEntryNumber(),
            EntryDateUtc = request.EntryDateUtc.Kind == DateTimeKind.Unspecified
                ? DateTime.SpecifyKind(request.EntryDateUtc, DateTimeKind.Utc)
                : request.EntryDateUtc.ToUniversalTime(),
            Description = request.Description.Trim(),
            Reference = request.Reference?.Trim(),
            Status = JournalEntryStatus.Draft,
            Lines = request.Lines.Select(l => new JournalEntryLine
            {
                AccountId = l.AccountId,
                Debit = l.Debit,
                Credit = l.Credit,
                Description = l.Description?.Trim()
            }).ToList()
        };

        entry.ValidateBalanced();
        if (request.PostImmediately)
        {
            entry.Post();
        }

        db.JournalEntries.Add(entry);
        await db.SaveChangesAsync(ct);

        return await GetJournalDtoByIdAsync(entry.Id, ct);
    }

    public async Task<JournalEntryDto> PostJournalEntryAsync(Guid journalEntryId, CancellationToken ct = default)
    {
        var entry = await db.JournalEntries
            .Include(j => j.Lines)
            .FirstOrDefaultAsync(j => j.Id == journalEntryId, ct)
            ?? throw new NotFoundException(nameof(JournalEntry), journalEntryId);

        entry.Post();
        await db.SaveChangesAsync(ct);

        return await GetJournalDtoByIdAsync(entry.Id, ct);
    }

    public async Task<JournalEntryDto> ReverseJournalEntryAsync(Guid journalEntryId, CancellationToken ct = default)
    {
        var original = await db.JournalEntries
            .Include(j => j.Lines)
            .FirstOrDefaultAsync(j => j.Id == journalEntryId, ct)
            ?? throw new NotFoundException(nameof(JournalEntry), journalEntryId);

        if (original.Status != JournalEntryStatus.Posted)
        {
            throw new BusinessRuleException("Only Posted journal entries can be reversed.");
        }

        original.Status = JournalEntryStatus.Reversed;

        var reversal = new JournalEntry
        {
            EntryNumber = GenerateEntryNumber(),
            EntryDateUtc = DateTime.UtcNow,
            Description = $"Reversal of {original.EntryNumber}: {original.Description}",
            Reference = original.EntryNumber,
            Status = JournalEntryStatus.Posted,
            Lines = original.Lines.Select(l => new JournalEntryLine
            {
                AccountId = l.AccountId,
                Debit = l.Credit,
                Credit = l.Debit,
                Description = $"Reversal: {l.Description}"
            }).ToList()
        };

        db.JournalEntries.Add(reversal);
        await db.SaveChangesAsync(ct);

        return await GetJournalDtoByIdAsync(reversal.Id, ct);
    }

    public async Task<PagedResult<JournalEntryDto>> ListJournalEntriesAsync(
        PagedQuery query,
        JournalEntryStatus? status = null,
        CancellationToken ct = default)
    {
        var entriesQuery = db.JournalEntries
            .AsNoTracking()
            .Include(j => j.Lines)
            .ThenInclude(l => l.Account)
            .AsQueryable();

        if (status.HasValue)
        {
            entriesQuery = entriesQuery.Where(j => j.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            entriesQuery = entriesQuery.Where(j =>
                j.EntryNumber.ToLower().Contains(term) ||
                j.Description.ToLower().Contains(term) ||
                (j.Reference != null && j.Reference.ToLower().Contains(term)));
        }

        var paged = await entriesQuery
            .OrderByDescending(j => j.EntryDateUtc)
            .ToPagedResultAsync(query, ct);

        return new PagedResult<JournalEntryDto>(
            paged.Items.Select(MapJournal).ToList(),
            paged.TotalCount,
            paged.Page,
            paged.PageSize);
    }

    public async Task<TrialBalanceDto> GetTrialBalanceAsync(CancellationToken ct = default)
    {
        var postedLines = await db.JournalEntryLines
            .AsNoTracking()
            .Where(l => l.JournalEntry.Status == JournalEntryStatus.Posted)
            .Select(l => new
            {
                l.AccountId,
                l.Account.Code,
                l.Account.Name,
                l.Account.Type,
                l.Debit,
                l.Credit
            })
            .ToListAsync(ct);

        var postedAggregates = postedLines
            .GroupBy(l => new { l.AccountId, l.Code, l.Name, l.Type })
            .Select(g => new TrialBalanceRowDto(
                g.Key.AccountId,
                g.Key.Code,
                g.Key.Name,
                g.Key.Type,
                g.Sum(x => x.Debit),
                g.Sum(x => x.Credit),
                g.Sum(x => x.Debit) - g.Sum(x => x.Credit)))
            .OrderBy(r => r.AccountCode)
            .ToList();

        var totalDebit = postedAggregates.Sum(r => r.TotalDebit);
        var totalCredit = postedAggregates.Sum(r => r.TotalCredit);

        return new TrialBalanceDto(
            DateTime.UtcNow,
            totalDebit,
            totalCredit,
            totalDebit == totalCredit,
            postedAggregates);
    }

    public async Task<FinancialSummaryDto> GetFinancialSummaryAsync(CancellationToken ct = default)
    {
        var tb = await GetTrialBalanceAsync(ct);

        decimal SumByType(AccountType type, bool creditNormal) =>
            tb.Rows.Where(r => r.Type == type)
                .Sum(r => creditNormal ? (r.TotalCredit - r.TotalDebit) : (r.TotalDebit - r.TotalCredit));

        var assets = SumByType(AccountType.Asset, creditNormal: false);
        var liabilities = SumByType(AccountType.Liability, creditNormal: true);
        var equity = SumByType(AccountType.Equity, creditNormal: true);
        var revenue = SumByType(AccountType.Revenue, creditNormal: true);
        var expenses = SumByType(AccountType.Expense, creditNormal: false);

        return new FinancialSummaryDto(assets, liabilities, equity, revenue, expenses, revenue - expenses);
    }

    public async Task<JournalEntry> PostSystemJournalAsync(
        string description,
        string reference,
        IReadOnlyList<(string AccountCode, decimal Debit, decimal Credit, string? LineDescription)> lines,
        CancellationToken ct = default)
    {
        var codes = lines.Select(l => l.AccountCode).Distinct().ToList();
        var accountsByCode = await db.Accounts
            .Where(a => codes.Contains(a.Code) && a.IsActive)
            .ToDictionaryAsync(a => a.Code, ct);

        foreach (var code in codes)
        {
            if (!accountsByCode.ContainsKey(code))
            {
                throw new BusinessRuleException($"System account '{code}' is not configured or is inactive.");
            }
        }

        var entry = new JournalEntry
        {
            EntryNumber = GenerateEntryNumber(),
            EntryDateUtc = DateTime.UtcNow,
            Description = description,
            Reference = reference,
            Status = JournalEntryStatus.Draft,
            Lines = lines
                .Where(l => l.Debit > 0 || l.Credit > 0)
                .Select(l => new JournalEntryLine
                {
                    AccountId = accountsByCode[l.AccountCode].Id,
                    Debit = decimal.Round(l.Debit, 2, MidpointRounding.AwayFromZero),
                    Credit = decimal.Round(l.Credit, 2, MidpointRounding.AwayFromZero),
                    Description = l.LineDescription
                })
                .ToList()
        };

        entry.Post();
        db.JournalEntries.Add(entry);
        return entry;
    }

    private async Task<JournalEntryDto> GetJournalDtoByIdAsync(Guid id, CancellationToken ct)
    {
        var entry = await db.JournalEntries
            .AsNoTracking()
            .Include(j => j.Lines)
            .ThenInclude(l => l.Account)
            .FirstOrDefaultAsync(j => j.Id == id, ct)
            ?? throw new NotFoundException(nameof(JournalEntry), id);

        return MapJournal(entry);
    }

    private static JournalEntryDto MapJournal(JournalEntry entry) =>
        new(
            entry.Id,
            entry.EntryNumber,
            entry.EntryDateUtc,
            entry.Description,
            entry.Reference,
            entry.Status,
            entry.Lines.Sum(l => l.Debit),
            entry.Lines.Sum(l => l.Credit),
            entry.Lines.Select(l => new JournalLineDto(
                l.Id,
                l.AccountId,
                l.Account.Code,
                l.Account.Name,
                l.Debit,
                l.Credit,
                l.Description)).ToList());

    private static string GenerateEntryNumber() => $"JE-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpperInvariant()}";
}

