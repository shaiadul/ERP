using Asp.Versioning;
using Erp.Application.Common;
using Erp.Application.Modules.Accounting;
using Erp.Domain.Common;
using Erp.Domain.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace dotNetWebApi.Controllers;

[ApiController]
[ApiVersion(1.0)]
[Authorize(Roles = $"{Roles.Admin},{Roles.FinanceManager}")]
[Route("api/v{version:apiVersion}/accounting")]
public sealed class AccountingController(IAccountingService accountingService) : ControllerBase
{
    [HttpPost("accounts")]
    public async Task<ActionResult<AccountDto>> CreateAccount([FromBody] CreateAccountRequest request, CancellationToken ct)
    {
        var created = await accountingService.CreateAccountAsync(request, ct);
        return Created($"/api/v1/accounting/accounts/{created.Id}", created);
    }

    [HttpGet("accounts")]
    public async Task<ActionResult<PagedResult<AccountDto>>> ListAccounts(
        [FromQuery] PagedQuery query,
        [FromQuery] AccountType? type,
        CancellationToken ct) =>
        Ok(await accountingService.ListAccountsAsync(query, type, ct));

    [HttpPost("journal-entries")]
    public async Task<ActionResult<JournalEntryDto>> CreateJournalEntry([FromBody] CreateJournalEntryRequest request, CancellationToken ct)
    {
        var created = await accountingService.CreateJournalEntryAsync(request, ct);
        return Created($"/api/v1/accounting/journal-entries/{created.Id}", created);
    }

    [HttpPost("journal-entries/{id:guid}/post")]
    public async Task<ActionResult<JournalEntryDto>> PostJournalEntry(Guid id, CancellationToken ct) =>
        Ok(await accountingService.PostJournalEntryAsync(id, ct));

    [HttpPost("journal-entries/{id:guid}/reverse")]
    public async Task<ActionResult<JournalEntryDto>> ReverseJournalEntry(Guid id, CancellationToken ct) =>
        Ok(await accountingService.ReverseJournalEntryAsync(id, ct));

    [HttpGet("journal-entries")]
    public async Task<ActionResult<PagedResult<JournalEntryDto>>> ListJournalEntries(
        [FromQuery] PagedQuery query,
        [FromQuery] JournalEntryStatus? status,
        CancellationToken ct) =>
        Ok(await accountingService.ListJournalEntriesAsync(query, status, ct));

    [HttpGet("reports/trial-balance")]
    public async Task<ActionResult<TrialBalanceDto>> GetTrialBalance(CancellationToken ct) =>
        Ok(await accountingService.GetTrialBalanceAsync(ct));

    [HttpGet("reports/financial-summary")]
    public async Task<ActionResult<FinancialSummaryDto>> GetFinancialSummary(CancellationToken ct) =>
        Ok(await accountingService.GetFinancialSummaryAsync(ct));
}

