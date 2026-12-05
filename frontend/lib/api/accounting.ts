import { apiRequest, buildQueryString } from "@/lib/api/client";
import type {
  AccountDto,
  AccountType,
  CreateAccountRequest,
  CreateJournalEntryRequest,
  FinancialSummaryDto,
  JournalEntryDto,
  JournalEntryStatus,
  PagedQuery,
  PagedResult,
  TrialBalanceDto,
} from "@/lib/types/erp";

export const accountingApi = {
  listAccounts: (query: PagedQuery & { type?: AccountType }) =>
    apiRequest<PagedResult<AccountDto>>(
      `/api/v1/accounting/accounts${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        type: query.type,
      })}`
    ),

  createAccount: (request: CreateAccountRequest) =>
    apiRequest<AccountDto>("/api/v1/accounting/accounts", {
      method: "POST",
      body: request,
    }),

  listJournalEntries: (query: PagedQuery & { status?: JournalEntryStatus }) =>
    apiRequest<PagedResult<JournalEntryDto>>(
      `/api/v1/accounting/journal-entries${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        status: query.status,
      })}`
    ),

  createJournalEntry: (request: CreateJournalEntryRequest) =>
    apiRequest<JournalEntryDto>("/api/v1/accounting/journal-entries", {
      method: "POST",
      body: request,
    }),

  postJournalEntry: (id: string) =>
    apiRequest<JournalEntryDto>(`/api/v1/accounting/journal-entries/${id}/post`, {
      method: "POST",
    }),

  reverseJournalEntry: (id: string) =>
    apiRequest<JournalEntryDto>(`/api/v1/accounting/journal-entries/${id}/reverse`, {
      method: "POST",
    }),

  getTrialBalance: () => apiRequest<TrialBalanceDto>("/api/v1/accounting/reports/trial-balance"),

  getFinancialSummary: () =>
    apiRequest<FinancialSummaryDto>("/api/v1/accounting/reports/financial-summary"),
};

