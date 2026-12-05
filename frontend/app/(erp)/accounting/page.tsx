"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Landmark,
  Plus,
  RotateCcw,
  Scale,
  ShieldAlert,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { StatusBadge } from "@/components/erp/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataColumn } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/drawer";
import { FormField, Input, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { StatCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { accountingApi } from "@/lib/api/accounting";
import { extractErrorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  AccountDto,
  AccountType,
  FinancialSummaryDto,
  JournalEntryDto,
  JournalEntryStatus,
  TrialBalanceDto,
  TrialBalanceRowDto,
} from "@/lib/types/erp";
import { formatCurrency, formatDateTime, todayDateInput } from "@/lib/utils/format";

type AccountingTab = "journals" | "trial-balance" | "accounts";

interface JournalLineDraft {
  accountId: string;
  debit: string;
  credit: string;
  description: string;
}

export default function AccountingPage() {
  const { hasAnyRole } = useAuth();
  const canAccess = hasAnyRole("FinanceManager");
  const toast = useToast();

  const [tab, setTab] = useState<AccountingTab>("journals");
  const [summary, setSummary] = useState<FinancialSummaryDto | null>(null);
  const [allAccounts, setAllAccounts] = useState<AccountDto[]>([]);

  // Journal Entries
  const [journals, setJournals] = useState<JournalEntryDto[]>([]);
  const [jeTotal, setJeTotal] = useState(0);
  const [jeTotalPages, setJeTotalPages] = useState(1);
  const [jePage, setJePage] = useState(1);
  const [jeSearch, setJeSearch] = useState("");
  const [jeStatus, setJeStatus] = useState<JournalEntryStatus | "">("");
  const [jeLoading, setJeLoading] = useState(true);
  const [jeError, setJeError] = useState<string | null>(null);

  // Trial Balance
  const [trialBalance, setTrialBalance] = useState<TrialBalanceDto | null>(null);
  const [tbLoading, setTbLoading] = useState(false);
  const [tbError, setTbError] = useState<string | null>(null);

  // Chart of Accounts
  const [accounts, setAccounts] = useState<AccountDto[]>([]);
  const [accTotal, setAccTotal] = useState(0);
  const [accTotalPages, setAccTotalPages] = useState(1);
  const [accPage, setAccPage] = useState(1);
  const [accSearch, setAccSearch] = useState("");
  const [accType, setAccType] = useState<AccountType | "">("");
  const [accLoading, setAccLoading] = useState(false);
  const [accError, setAccError] = useState<string | null>(null);

  // Detail Drawer
  const [selectedJe, setSelectedJe] = useState<JournalEntryDto | null>(null);
  const [actingJe, setActingJe] = useState(false);

  // Create Account Modal
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [newAccCode, setNewAccCode] = useState("");
  const [newAccName, setNewAccName] = useState("");
  const [newAccType, setNewAccType] = useState<AccountType>("Expense");
  const [newAccDesc, setNewAccDesc] = useState("");
  const [savingAcc, setSavingAcc] = useState(false);

  // Create Journal Entry Modal
  const [jeModalOpen, setJeModalOpen] = useState(false);
  const [jeDate, setJeDate] = useState(todayDateInput());
  const [jeDesc, setJeDesc] = useState("");
  const [jeRef, setJeRef] = useState("");
  const [jePostNow, setJePostNow] = useState(true);
  const [jeLines, setJeLines] = useState<JournalLineDraft[]>([
    { accountId: "", debit: "0", credit: "0", description: "" },
    { accountId: "", debit: "0", credit: "0", description: "" },
  ]);
  const [savingJe, setSavingJe] = useState(false);

  const loadSummaryAndAccounts = useCallback(async () => {
    if (!canAccess) return;
    try {
      const [sumRes, accRes] = await Promise.all([
        accountingApi.getFinancialSummary(),
        accountingApi.listAccounts({ page: 1, pageSize: 100 }),
      ]);
      setSummary(sumRes);
      setAllAccounts(accRes.items);
    } catch {
      // handled in tabs
    }
  }, [canAccess]);

  const loadJournals = useCallback(async () => {
    if (!canAccess) return;
    setJeLoading(true);
    setJeError(null);
    try {
      const res = await accountingApi.listJournalEntries({
        page: jePage,
        pageSize: 15,
        search: jeSearch,
        status: jeStatus || undefined,
      });
      setJournals(res.items);
      setJeTotal(res.totalCount);
      setJeTotalPages(res.totalPages);
    } catch (err) {
      setJeError(extractErrorMessage(err));
    } finally {
      setJeLoading(false);
    }
  }, [canAccess, jePage, jeSearch, jeStatus]);

  const loadTrialBalance = useCallback(async () => {
    if (!canAccess) return;
    setTbLoading(true);
    setTbError(null);
    try {
      setTrialBalance(await accountingApi.getTrialBalance());
    } catch (err) {
      setTbError(extractErrorMessage(err));
    } finally {
      setTbLoading(false);
    }
  }, [canAccess]);

  const loadAccounts = useCallback(async () => {
    if (!canAccess) return;
    setAccLoading(true);
    setAccError(null);
    try {
      const res = await accountingApi.listAccounts({
        page: accPage,
        pageSize: 20,
        search: accSearch,
        type: accType || undefined,
      });
      setAccounts(res.items);
      setAccTotal(res.totalCount);
      setAccTotalPages(res.totalPages);
    } catch (err) {
      setAccError(extractErrorMessage(err));
    } finally {
      setAccLoading(false);
    }
  }, [canAccess, accPage, accSearch, accType]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadSummaryAndAccounts();
    });
  }, [loadSummaryAndAccounts]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "journals") void loadJournals();
      if (tab === "trial-balance") void loadTrialBalance();
      if (tab === "accounts") void loadAccounts();
    });
  }, [tab, loadJournals, loadTrialBalance, loadAccounts]);

  if (!canAccess) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center dark:border-rose-900/50 dark:bg-rose-950/30">
        <ShieldAlert className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
        <h2 className="mt-3 text-base font-semibold text-text-primary">
          Finance Access Required
        </h2>
        <p className="mt-1 text-sm text-text-secondary">
          General Ledger and Financial Reports are restricted to Admin and FinanceManager roles.
        </p>
      </div>
    );
  }

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAcc(true);
    try {
      await accountingApi.createAccount({
        code: newAccCode,
        name: newAccName,
        type: newAccType,
        description: newAccDesc || undefined,
      });
      toast.success("Account created", `${newAccCode} — ${newAccName}`);
      setAccModalOpen(false);
      setNewAccCode("");
      setNewAccName("");
      setNewAccDesc("");
      await Promise.all([loadAccounts(), loadSummaryAndAccounts()]);
    } catch (err) {
      toast.error("Failed to create account", extractErrorMessage(err));
    } finally {
      setSavingAcc(false);
    }
  };

  const totalDraftDebit = jeLines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalDraftCredit = jeLines.reduce((s, l) => s + Number(l.credit || 0), 0);
  const isDraftBalanced =
    totalDraftDebit > 0 && Math.abs(totalDraftDebit - totalDraftCredit) < 0.005;

  const handleCreateJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingJe(true);
    try {
      const created = await accountingApi.createJournalEntry({
        entryDateUtc: new Date(jeDate).toISOString(),
        description: jeDesc,
        reference: jeRef || undefined,
        postImmediately: jePostNow,
        lines: jeLines.map((l) => ({
          accountId: l.accountId,
          debit: Number(l.debit || 0),
          credit: Number(l.credit || 0),
          description: l.description || undefined,
        })),
      });
      toast.success(
        "Journal Entry saved",
        `${created.entryNumber} (${created.status})`
      );
      setJeModalOpen(false);
      setJeDesc("");
      setJeRef("");
      await Promise.all([loadJournals(), loadSummaryAndAccounts()]);
      if (tab === "trial-balance") await loadTrialBalance();
    } catch (err) {
      toast.error("Failed to save journal entry", extractErrorMessage(err));
    } finally {
      setSavingJe(false);
    }
  };

  const handlePostJe = async (je: JournalEntryDto) => {
    setActingJe(true);
    try {
      const updated = await accountingApi.postJournalEntry(je.id);
      toast.success("Journal Posted", `${updated.entryNumber} posted to General Ledger.`);
      setSelectedJe(updated);
      await Promise.all([loadJournals(), loadSummaryAndAccounts()]);
    } catch (err) {
      toast.error("Post failed", extractErrorMessage(err));
    } finally {
      setActingJe(false);
    }
  };

  const handleReverseJe = async (je: JournalEntryDto) => {
    setActingJe(true);
    try {
      const reversal = await accountingApi.reverseJournalEntry(je.id);
      toast.info(
        "Journal Reversed",
        `Created offsetting entry ${reversal.entryNumber}.`
      );
      setSelectedJe(reversal);
      await Promise.all([loadJournals(), loadSummaryAndAccounts()]);
    } catch (err) {
      toast.error("Reversal failed", extractErrorMessage(err));
    } finally {
      setActingJe(false);
    }
  };

  const journalColumns: DataColumn<JournalEntryDto>[] = [
    {
      key: "entryNumber",
      header: "Entry #",
      render: (j) => (
        <span className="font-mono text-xs font-semibold text-accent-text">
          {j.entryNumber}
        </span>
      ),
    },
    {
      key: "description",
      header: "Description",
      render: (j) => (
        <div>
          <p className="font-medium text-text-primary">{j.description}</p>
          {j.reference && (
            <p className="font-mono text-[11px] text-text-muted">Ref: {j.reference}</p>
          )}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (j) => <StatusBadge status={j.status} />,
    },
    {
      key: "debit",
      header: "Total Debit",
      align: "right",
      render: (j) => (
        <span className="font-mono tabular-nums">{formatCurrency(j.totalDebit)}</span>
      ),
    },
    {
      key: "credit",
      header: "Total Credit",
      align: "right",
      render: (j) => (
        <span className="font-mono tabular-nums">{formatCurrency(j.totalCredit)}</span>
      ),
    },
    {
      key: "date",
      header: "Entry Date",
      render: (j) => (
        <span className="text-xs text-text-muted">{formatDateTime(j.entryDateUtc)}</span>
      ),
    },
  ];

  const tbColumns: DataColumn<TrialBalanceRowDto>[] = [
    {
      key: "code",
      header: "Code",
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-accent-text">
          {r.accountCode}
        </span>
      ),
    },
    {
      key: "name",
      header: "Account Name",
      render: (r) => <span className="font-medium text-text-primary">{r.accountName}</span>,
    },
    {
      key: "type",
      header: "Type",
      render: (r) => <StatusBadge status={r.type} />,
    },
    {
      key: "debit",
      header: "Total Debit",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">{formatCurrency(r.totalDebit)}</span>
      ),
    },
    {
      key: "credit",
      header: "Total Credit",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">{formatCurrency(r.totalCredit)}</span>
      ),
    },
    {
      key: "net",
      header: "Net Balance",
      align: "right",
      render: (r) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(r.netBalance)}
        </span>
      ),
    },
  ];

  const accountColumns: DataColumn<AccountDto>[] = [
    {
      key: "code",
      header: "Code",
      render: (a) => (
        <span className="font-mono text-xs font-semibold text-accent-text">{a.code}</span>
      ),
    },
    {
      key: "name",
      header: "Account Name",
      render: (a) => (
        <div>
          <p className="font-medium text-text-primary">{a.name}</p>
          {a.description && (
            <p className="text-xs text-text-muted">{a.description}</p>
          )}
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (a) => <StatusBadge status={a.type} />,
    },
    {
      key: "origin",
      header: "Category",
      render: (a) => (
        <Badge tone={a.isSystemAccount ? "indigo" : "neutral"}>
          {a.isSystemAccount ? "System Default" : "Custom"}
        </Badge>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (a) => (
        <Badge tone={a.isActive ? "emerald" : "neutral"} dot>
          {a.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financial Accounting"
        title="General Ledger & Reports"
        description="Double-entry journal ledger, Chart of Accounts (1000–5100), automated module postings, and live Trial Balance."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={() => setAccModalOpen(true)}
            >
              New Account
            </Button>
            <Button
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setJeLines([
                  { accountId: allAccounts[0]?.id ?? "", debit: "0", credit: "0", description: "" },
                  {
                    accountId: allAccounts[1]?.id ?? allAccounts[0]?.id ?? "",
                    debit: "0",
                    credit: "0",
                    description: "",
                  },
                ]);
                setJeModalOpen(true);
              }}
            >
              New Journal Entry
            </Button>
          </>
        }
      />

      {summary && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Assets"
            value={formatCurrency(summary.totalAssets)}
            tone="indigo"
            icon={<Landmark className="h-5 w-5" />}
          />
          <StatCard
            label="Total Liabilities"
            value={formatCurrency(summary.totalLiabilities)}
            hint={`Equity: ${formatCurrency(summary.totalEquity)}`}
            tone="amber"
            icon={<Scale className="h-5 w-5" />}
          />
          <StatCard
            label="Total Revenue"
            value={formatCurrency(summary.totalRevenue)}
            hint={`Expenses: ${formatCurrency(summary.totalExpenses)}`}
            tone="emerald"
            icon={<TrendingUp className="h-5 w-5" />}
          />
          <StatCard
            label="Net Income"
            value={formatCurrency(summary.netIncome)}
            tone={summary.netIncome >= 0 ? "emerald" : "rose"}
            icon={<BookOpen className="h-5 w-5" />}
          />
        </div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            id: "journals",
            label: "Journal Entries",
            count: jeTotal || undefined,
            icon: <BookOpen className="h-4 w-4" />,
          },
          {
            id: "trial-balance",
            label: "Trial Balance",
            icon: <Scale className="h-4 w-4" />,
          },
          {
            id: "accounts",
            label: "Chart of Accounts",
            count: accTotal || allAccounts.length || undefined,
            icon: <Landmark className="h-4 w-4" />,
          },
        ]}
      />

      {tab === "journals" && (
        <DataTable
          columns={journalColumns}
          data={journals}
          getRowKey={(j) => j.id}
          loading={jeLoading}
          error={jeError}
          onRowClick={(j) => setSelectedJe(j)}
          search={jeSearch}
          onSearchChange={(v) => {
            setJeSearch(v);
            setJePage(1);
          }}
          searchPlaceholder="Search entry #, description, or ref..."
          toolbarExtra={
            <Select
              value={jeStatus}
              onChange={(e) => {
                setJeStatus(e.target.value as JournalEntryStatus | "");
                setJePage(1);
              }}
              className="h-8.5 w-40 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Posted">Posted</option>
              <option value="Reversed">Reversed</option>
            </Select>
          }
          onRefresh={() => void loadJournals()}
          page={jePage}
          totalPages={jeTotalPages}
          totalCount={jeTotal}
          pageSize={15}
          onPageChange={setJePage}
        />
      )}

      {tab === "trial-balance" && (
        <div className="space-y-4">
          {trialBalance && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border-subtle bg-surface px-5 py-3.5">
              <div className="flex items-center gap-3">
                <Badge tone={trialBalance.isBalanced ? "emerald" : "rose"} dot>
                  {trialBalance.isBalanced ? "Ledger Balanced" : "Out of Balance"}
                </Badge>
                <span className="text-xs text-text-muted">
                  As of {formatDateTime(trialBalance.asOfUtc)}
                </span>
              </div>
              <div className="flex items-center gap-6 text-xs">
                <div>
                  <span className="text-text-muted mr-1.5">Total Debit:</span>
                  <span className="font-mono font-semibold text-text-primary">
                    {formatCurrency(trialBalance.totalDebit)}
                  </span>
                </div>
                <div>
                  <span className="text-text-muted mr-1.5">Total Credit:</span>
                  <span className="font-mono font-semibold text-text-primary">
                    {formatCurrency(trialBalance.totalCredit)}
                  </span>
                </div>
              </div>
            </div>
          )}
          <DataTable
            columns={tbColumns}
            data={trialBalance?.rows ?? []}
            getRowKey={(r) => r.accountId}
            loading={tbLoading}
            error={tbError}
            emptyTitle="No posted journal activity"
            emptyDescription="Posted journal entries will appear in the Trial Balance."
            onRefresh={() => void loadTrialBalance()}
          />
        </div>
      )}

      {tab === "accounts" && (
        <DataTable
          columns={accountColumns}
          data={accounts}
          getRowKey={(a) => a.id}
          loading={accLoading}
          error={accError}
          search={accSearch}
          onSearchChange={(v) => {
            setAccSearch(v);
            setAccPage(1);
          }}
          searchPlaceholder="Search account code or name..."
          toolbarExtra={
            <Select
              value={accType}
              onChange={(e) => {
                setAccType(e.target.value as AccountType | "");
                setAccPage(1);
              }}
              className="h-8.5 w-40 text-xs"
            >
              <option value="">All Types</option>
              <option value="Asset">Asset</option>
              <option value="Liability">Liability</option>
              <option value="Equity">Equity</option>
              <option value="Revenue">Revenue</option>
              <option value="Expense">Expense</option>
            </Select>
          }
          onRefresh={() => void loadAccounts()}
          page={accPage}
          totalPages={accTotalPages}
          totalCount={accTotal}
          pageSize={20}
          onPageChange={setAccPage}
        />
      )}

      {/* Journal Entry Detail Drawer */}
      <Drawer
        open={Boolean(selectedJe)}
        onClose={() => setSelectedJe(null)}
        title={selectedJe ? `Journal Entry ${selectedJe.entryNumber}` : ""}
        subtitle={selectedJe ? formatDateTime(selectedJe.entryDateUtc) : undefined}
        footer={
          selectedJe && (
            <div className="flex items-center justify-end gap-2">
              {selectedJe.status === "Draft" && (
                <Button
                  size="sm"
                  variant="success"
                  loading={actingJe}
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  onClick={() => void handlePostJe(selectedJe)}
                >
                  Post Entry
                </Button>
              )}
              {selectedJe.status === "Posted" && (
                <Button
                  size="sm"
                  variant="outline"
                  loading={actingJe}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                  onClick={() => void handleReverseJe(selectedJe)}
                >
                  Reverse Entry
                </Button>
              )}
            </div>
          )
        }
      >
        {selectedJe && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border-subtle bg-surface-muted/50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <StatusBadge status={selectedJe.status} />
                {selectedJe.reference && (
                  <span className="font-mono text-xs text-text-muted">
                    Ref: {selectedJe.reference}
                  </span>
                )}
              </div>
              <p className="text-sm font-medium text-text-primary">{selectedJe.description}</p>
            </div>

            <div className="rounded-xl border border-border-subtle overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-surface-muted/60 border-b border-border-subtle">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-text-muted">
                      Account
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-text-muted">
                      Debit
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-text-muted">
                      Credit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {selectedJe.lines.map((line) => (
                    <tr key={line.id}>
                      <td className="px-3 py-2.5">
                        <span className="font-mono font-semibold text-accent-text mr-1.5">
                          {line.accountCode}
                        </span>
                        <span className="text-text-primary">{line.accountName}</span>
                        {line.description && (
                          <p className="text-[11px] text-text-muted">{line.description}</p>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {line.debit > 0 ? formatCurrency(line.debit) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {line.credit > 0 ? formatCurrency(line.credit) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-surface-muted/40 border-t border-border-subtle font-semibold">
                  <tr>
                    <td className="px-3 py-2">Totals</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatCurrency(selectedJe.totalDebit)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums">
                      {formatCurrency(selectedJe.totalCredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create Account Modal */}
      <Modal
        open={accModalOpen}
        onClose={() => setAccModalOpen(false)}
        title="Create GL Account"
        footer={
          <>
            <Button variant="outline" onClick={() => setAccModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="account-form" loading={savingAcc}>
              Create Account
            </Button>
          </>
        }
      >
        <form id="account-form" onSubmit={handleCreateAccount} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Account Code" required>
              <Input
                required
                maxLength={20}
                value={newAccCode}
                onChange={(e) => setNewAccCode(e.target.value)}
                placeholder="5200"
              />
            </FormField>
            <FormField label="Account Type" required>
              <Select
                value={newAccType}
                onChange={(e) => setNewAccType(e.target.value as AccountType)}
              >
                <option value="Asset">Asset</option>
                <option value="Liability">Liability</option>
                <option value="Equity">Equity</option>
                <option value="Revenue">Revenue</option>
                <option value="Expense">Expense</option>
              </Select>
            </FormField>
          </div>
          <FormField label="Account Name" required>
            <Input
              required
              maxLength={150}
              value={newAccName}
              onChange={(e) => setNewAccName(e.target.value)}
              placeholder="Cloud Infrastructure Expense"
            />
          </FormField>
          <FormField label="Description">
            <Input
              value={newAccDesc}
              onChange={(e) => setNewAccDesc(e.target.value)}
              placeholder="Optional usage notes"
            />
          </FormField>
        </form>
      </Modal>

      {/* Create Journal Entry Modal */}
      <Modal
        open={jeModalOpen}
        onClose={() => setJeModalOpen(false)}
        title="Create Double-Entry Journal"
        description="Total Debits must equal Total Credits before posting."
        size="xl"
        footer={
          <>
            <div className="mr-auto flex items-center gap-3 text-xs">
              <span>
                Dr:{" "}
                <strong className="font-mono">{formatCurrency(totalDraftDebit)}</strong>
              </span>
              <span>
                Cr:{" "}
                <strong className="font-mono">{formatCurrency(totalDraftCredit)}</strong>
              </span>
              <Badge tone={isDraftBalanced ? "emerald" : "amber"}>
                {isDraftBalanced ? "Balanced" : "Unbalanced"}
              </Badge>
            </div>
            <Button variant="outline" onClick={() => setJeModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="je-form"
              loading={savingJe}
              disabled={!isDraftBalanced}
            >
              {jePostNow ? "Save & Post" : "Save Draft"}
            </Button>
          </>
        }
      >
        <form id="je-form" onSubmit={handleCreateJournal} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Entry Date" required>
              <Input
                type="date"
                required
                value={jeDate}
                onChange={(e) => setJeDate(e.target.value)}
              />
            </FormField>
            <FormField label="Reference">
              <Input
                value={jeRef}
                onChange={(e) => setJeRef(e.target.value)}
                placeholder="ADJ-2026-01"
              />
            </FormField>
            <FormField label="Posting Mode">
              <label className="inline-flex h-9 items-center gap-2 text-xs font-medium text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={jePostNow}
                  onChange={(e) => setJePostNow(e.target.checked)}
                  className="h-4 w-4 accent-indigo-600"
                />
                Post immediately to GL
              </label>
            </FormField>
          </div>

          <FormField label="Description" required>
            <Input
              required
              maxLength={300}
              value={jeDesc}
              onChange={(e) => setJeDesc(e.target.value)}
              placeholder="Monthly office rent accrual"
            />
          </FormField>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Journal Lines (Min 2)
              </label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                leftIcon={<Plus className="h-3 w-3" />}
                onClick={() =>
                  setJeLines((prev) => [
                    ...prev,
                    { accountId: allAccounts[0]?.id ?? "", debit: "0", credit: "0", description: "" },
                  ])
                }
              >
                Add Line
              </Button>
            </div>
            {jeLines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-end rounded-xl border border-border-subtle p-3 bg-surface-muted/30"
              >
                <div className="col-span-12 sm:col-span-5">
                  <FormField label="Account" required>
                    <Select
                      required
                      value={line.accountId}
                      onChange={(e) =>
                        setJeLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, accountId: e.target.value } : item
                          )
                        )
                      }
                    >
                      <option value="">Select account...</option>
                      {allAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} — {a.name}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                </div>
                <div className="col-span-5 sm:col-span-2">
                  <FormField label="Debit">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.debit}
                      onChange={(e) =>
                        setJeLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, debit: e.target.value } : item
                          )
                        )
                      }
                    />
                  </FormField>
                </div>
                <div className="col-span-5 sm:col-span-2">
                  <FormField label="Credit">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.credit}
                      onChange={(e) =>
                        setJeLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, credit: e.target.value } : item
                          )
                        )
                      }
                    />
                  </FormField>
                </div>
                <div className="col-span-10 sm:col-span-2">
                  <FormField label="Memo">
                    <Input
                      value={line.description}
                      onChange={(e) =>
                        setJeLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, description: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Line note"
                    />
                  </FormField>
                </div>
                <div className="col-span-2 sm:col-span-1 flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={jeLines.length <= 2}
                    onClick={() =>
                      setJeLines((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove line"
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </form>
      </Modal>
    </div>
  );
}
