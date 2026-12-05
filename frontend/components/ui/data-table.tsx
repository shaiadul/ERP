"use client";

import React from "react";
import { ChevronLeft, ChevronRight, Loader2, RefreshCw, Search } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  className?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataColumn<T>[];
  data: T[];
  getRowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  toolbarExtra?: React.ReactNode;
  onRefresh?: () => void;
  page?: number;
  totalPages?: number;
  totalCount?: number;
  pageSize?: number;
  onPageChange?: (nextPage: number) => void;
}

export function DataTable<T>({
  columns,
  data,
  getRowKey,
  loading = false,
  error = null,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your filters or create a new record.",
  emptyAction,
  onRowClick,
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  toolbarExtra,
  onRefresh,
  page = 1,
  totalPages = 1,
  totalCount,
  pageSize = 20,
  onPageChange,
}: DataTableProps<T>) {
  const hasToolbar = Boolean(onSearchChange || toolbarExtra || onRefresh);
  const showPagination = Boolean(onPageChange && totalCount !== undefined);

  return (
    <div className="rounded-xl border border-border-subtle bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      {hasToolbar && (
        <div className="flex flex-col gap-3 border-b border-border-subtle px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between bg-surface">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            {onSearchChange && (
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                <Input
                  value={search ?? ""}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="pl-8.5 h-8.5 text-xs"
                />
              </div>
            )}
            {toolbarExtra}
          </div>
          {onRefresh && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              leftIcon={<RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />}
            >
              Refresh
            </Button>
          )}
        </div>
      )}

      {error ? (
        <div className="p-8 text-center">
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
          {onRefresh && (
            <Button variant="outline" size="sm" className="mt-3" onClick={onRefresh}>
              Retry
            </Button>
          )}
        </div>
      ) : loading && data.length === 0 ? (
        <div className="flex items-center justify-center gap-2 py-14 text-sm text-text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          <span>Loading records...</span>
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-surface-muted/60">
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={cn(
                      "px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted whitespace-nowrap",
                      col.align === "right" && "text-right",
                      col.align === "center" && "text-center",
                      col.className
                    )}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {data.map((row) => (
                <tr
                  key={getRowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "transition-colors",
                    onRowClick && "cursor-pointer hover:bg-surface-muted/60"
                  )}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-4 py-3 text-sm text-text-primary align-middle",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.className
                      )}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showPagination && totalCount !== undefined && totalCount > 0 && (
        <div className="flex flex-col gap-2 border-t border-border-subtle px-4 py-3 text-xs text-text-muted sm:flex-row sm:items-center sm:justify-between bg-surface">
          <div>
            Showing{" "}
            <span className="font-medium text-text-primary font-mono tabular-nums">
              {(page - 1) * pageSize + 1}
            </span>
            –
            <span className="font-medium text-text-primary font-mono tabular-nums">
              {Math.min(page * pageSize, totalCount)}
            </span>{" "}
            of{" "}
            <span className="font-medium text-text-primary font-mono tabular-nums">
              {totalCount}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="xs"
              disabled={page <= 1 || loading}
              onClick={() => onPageChange?.(page - 1)}
              leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
            >
              Prev
            </Button>
            <span className="px-2 font-mono tabular-nums text-text-secondary">
              {page} / {Math.max(1, totalPages)}
            </span>
            <Button
              variant="outline"
              size="xs"
              disabled={page >= totalPages || loading}
              onClick={() => onPageChange?.(page + 1)}
              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

