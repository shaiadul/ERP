using Erp.Domain.Common;
using Erp.Domain.Enums;

namespace Erp.Domain.Entities.Accounting;

public sealed class Account : BaseEntity
{
    public required string Code { get; set; }
    public required string Name { get; set; }
    public AccountType Type { get; set; }
    public string? Description { get; set; }
    public bool IsActive { get; set; } = true;
    public bool IsSystemAccount { get; set; }

    public ICollection<JournalEntryLine> JournalLines { get; set; } = [];
}

public sealed class JournalEntry : BaseEntity
{
    public required string EntryNumber { get; set; }
    public DateTime EntryDateUtc { get; set; } = DateTime.UtcNow;
    public required string Description { get; set; }
    public string? Reference { get; set; }
    public JournalEntryStatus Status { get; set; } = JournalEntryStatus.Draft;

    public ICollection<JournalEntryLine> Lines { get; set; } = [];

    public void ValidateBalanced()
    {
        if (Lines.Count < 2)
        {
            throw new BusinessRuleException("A journal entry must contain at least two lines.");
        }

        foreach (var line in Lines)
        {
            if (line.Debit < 0 || line.Credit < 0)
            {
                throw new BusinessRuleException("Journal entry line amounts cannot be negative.");
            }

            if ((line.Debit > 0 && line.Credit > 0) || (line.Debit == 0 && line.Credit == 0))
            {
                throw new BusinessRuleException("Each journal line must have either a positive debit or a positive credit, not both or neither.");
            }
        }

        var totalDebit = Lines.Sum(l => l.Debit);
        var totalCredit = Lines.Sum(l => l.Credit);

        if (totalDebit != totalCredit || totalDebit <= 0)
        {
            throw new BusinessRuleException($"Journal entry is not balanced. Total Debit ({totalDebit}) must equal Total Credit ({totalCredit}).");
        }
    }

    public void Post()
    {
        if (Status != JournalEntryStatus.Draft)
        {
            throw new BusinessRuleException($"Only Draft journal entries can be posted. Current status: {Status}.");
        }

        ValidateBalanced();
        Status = JournalEntryStatus.Posted;
    }
}

public sealed class JournalEntryLine : BaseEntity
{
    public Guid JournalEntryId { get; set; }
    public JournalEntry JournalEntry { get; set; } = null!;

    public Guid AccountId { get; set; }
    public Account Account { get; set; } = null!;

    public decimal Debit { get; set; }
    public decimal Credit { get; set; }
    public string? Description { get; set; }
}

