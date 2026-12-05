using Microsoft.EntityFrameworkCore;

namespace Erp.Application.Common;

public record PagedQuery(int Page = 1, int PageSize = 20, string? Search = null)
{
    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize switch
    {
        < 1 => 20,
        > 100 => 100,
        _ => PageSize
    };
}

public sealed record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize)
{
    public int TotalPages => PageSize == 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
}

public static class QueryableExtensions
{
    public static async Task<PagedResult<T>> ToPagedResultAsync<T>(
        this IQueryable<T> query,
        PagedQuery paging,
        CancellationToken cancellationToken = default)
    {
        var page = paging.NormalizedPage;
        var pageSize = paging.NormalizedPageSize;
        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<T>(items, totalCount, page, pageSize);
    }
}

public static class SystemAccountCodes
{
    public const string Cash = "1000";
    public const string AccountsReceivable = "1100";
    public const string InventoryAsset = "1200";
    public const string AccountsPayable = "2000";
    public const string TaxPayable = "2100";
    public const string PayrollPayable = "2200";
    public const string OwnersEquity = "3000";
    public const string SalesRevenue = "4000";
    public const string CostOfGoodsSold = "5000";
    public const string SalariesExpense = "5100";
}

