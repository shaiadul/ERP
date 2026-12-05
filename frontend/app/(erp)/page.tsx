"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  DollarSign,
  Landmark,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import { StatusBadge } from "@/components/erp/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { accountingApi } from "@/lib/api/accounting";
import { extractErrorMessage } from "@/lib/api/client";
import { hrApi } from "@/lib/api/hr";
import { inventoryApi } from "@/lib/api/inventory";
import { procurementApi } from "@/lib/api/procurement";
import { salesApi } from "@/lib/api/sales";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  FinancialSummaryDto,
  InvoiceDto,
  LeaveRequestDto,
  PurchaseOrderDto,
  SalesOrderDto,
  StockLevelDto,
} from "@/lib/types/erp";
import { formatCurrency, formatDate, formatDateTime, formatNumber } from "@/lib/utils/format";

export default function DashboardPage() {
  const { user, hasAnyRole } = useAuth();
  const canViewFinance = hasAnyRole("FinanceManager");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [financial, setFinancial] = useState<FinancialSummaryDto | null>(null);
  const [lowStock, setLowStock] = useState<StockLevelDto[]>([]);
  const [lowStockTotal, setLowStockTotal] = useState(0);
  const [salesOrders, setSalesOrders] = useState<SalesOrderDto[]>([]);
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderDto[]>([]);
  const [pendingLeaves, setPendingLeaves] = useState<LeaveRequestDto[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tasks: Promise<void>[] = [
        inventoryApi
          .listStockLevels({ page: 1, pageSize: 5, lowStockOnly: true })
          .then((res) => {
            setLowStock(res.items);
            setLowStockTotal(res.totalCount);
          }),
        salesApi.listSalesOrders({ page: 1, pageSize: 5 }).then((res) => {
          setSalesOrders(res.items);
        }),
        salesApi.listInvoices({ page: 1, pageSize: 5 }).then((res) => {
          setInvoices(res.items);
        }),
        procurementApi.listPurchaseOrders({ page: 1, pageSize: 5 }).then((res) => {
          setPurchaseOrders(res.items);
        }),
        hrApi
          .listLeaveRequests({ page: 1, pageSize: 5, status: "Pending" })
          .then((res) => {
            setPendingLeaves(res.items);
          }),
      ];

      if (canViewFinance) {
        tasks.push(
          accountingApi.getFinancialSummary().then((res) => {
            setFinancial(res);
          })
        );
      }

      await Promise.all(tasks);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [canViewFinance]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadDashboard();
    });
  }, [loadDashboard]);

  const openReceivables = invoices
    .filter((i) => i.status !== "Paid" && i.status !== "Void")
    .reduce((acc, i) => acc + i.balanceDue, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Command Center"
        title={`Welcome back, ${user?.fullName ?? "Operator"}`}
        description="Real-time operational overview across Finance, Inventory, Procurement, Sales, and HR."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadDashboard()}
            loading={loading}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh Telemetry
          </Button>
        }
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Top KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canViewFinance && financial ? (
          <>
            <StatCard
              label="Total Revenue"
              value={formatCurrency(financial.totalRevenue)}
              hint={`Net Income: ${formatCurrency(financial.netIncome)}`}
              tone="emerald"
              icon={<TrendingUp className="h-5 w-5" />}
            />
            <StatCard
              label="Total Assets"
              value={formatCurrency(financial.totalAssets)}
              hint={`Liabilities: ${formatCurrency(financial.totalLiabilities)}`}
              tone="indigo"
              icon={<Landmark className="h-5 w-5" />}
            />
          </>
        ) : (
          <>
            <StatCard
              label="Recent Sales Orders"
              value={String(salesOrders.length)}
              hint="Latest orders in pipeline"
              tone="indigo"
              icon={<ShoppingCart className="h-5 w-5" />}
            />
            <StatCard
              label="Open Invoices Due"
              value={formatCurrency(openReceivables)}
              hint="Across recent invoices"
              tone="emerald"
              icon={<DollarSign className="h-5 w-5" />}
            />
          </>
        )}

        <StatCard
          label="Low Stock Alerts"
          value={String(lowStockTotal)}
          hint={lowStockTotal > 0 ? "SKUs at or below reorder level" : "All stock levels healthy"}
          tone={lowStockTotal > 0 ? "amber" : "emerald"}
          icon={<AlertTriangle className="h-5 w-5" />}
        />

        <StatCard
          label="Pending Leave Approvals"
          value={String(pendingLeaves.length)}
          hint="Awaiting HR review"
          tone="sky"
          icon={<CalendarClock className="h-5 w-5" />}
        />
      </div>

      {/* Middle Modules Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Sales Orders */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Sales Orders</CardTitle>
              <CardDescription>Latest customer orders and fulfillment state</CardDescription>
            </div>
            <Link
              href="/sales"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
            >
              Open Sales
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {salesOrders.length === 0 ? (
              <p className="p-6 text-center text-xs text-text-muted">No sales orders yet.</p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {salesOrders.map((so) => (
                  <div
                    key={so.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-muted/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-text-primary">
                          {so.orderNumber}
                        </span>
                        <StatusBadge status={so.status} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-text-secondary">
                        {so.customerName} • WH {so.warehouseCode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-text-primary tabular-nums">
                        {formatCurrency(so.totalAmount)}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        {formatDateTime(so.orderDateUtc)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Purchase Orders */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Recent Purchase Orders</CardTitle>
              <CardDescription>Supplier procurement and goods receipt status</CardDescription>
            </div>
            <Link
              href="/procurement"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
            >
              Open Procurement
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {purchaseOrders.length === 0 ? (
              <p className="p-6 text-center text-xs text-text-muted">No purchase orders yet.</p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {purchaseOrders.map((po) => (
                  <div
                    key={po.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-muted/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-text-primary">
                          {po.orderNumber}
                        </span>
                        <StatusBadge status={po.status} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-text-secondary">
                        {po.supplierName} • WH {po.warehouseCode}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-text-primary tabular-nums">
                        {formatCurrency(po.totalAmount)}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        {formatDateTime(po.orderDateUtc)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Low Stock Watchlist */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Inventory Reorder Watchlist</CardTitle>
              <CardDescription>Items at or below safety reorder threshold</CardDescription>
            </div>
            <Link
              href="/inventory"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
            >
              Open Inventory
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {lowStock.length === 0 ? (
              <div className="p-6 text-center text-xs text-text-muted flex flex-col items-center gap-2">
                <Boxes className="h-5 w-5 text-emerald-500" />
                <span>No low-stock alerts right now.</span>
              </div>
            ) : (
              <div className="divide-y divide-border-subtle">
                {lowStock.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text-primary truncate">
                        <span className="font-mono text-accent-text mr-1.5">
                          {item.productSku}
                        </span>
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        Warehouse {item.warehouseCode} • Reorder at{" "}
                        {formatNumber(item.reorderLevel)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-sm font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                        {formatNumber(item.availableQuantity)} avail
                      </p>
                      <p className="text-[11px] text-text-muted">
                        {formatNumber(item.quantityOnHand)} on hand
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pending Leaves / Quick Actions */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Pending Leave Requests & Quick Links</CardTitle>
              <CardDescription>HR approvals and fast module navigation</CardDescription>
            </div>
            <Link
              href="/hr"
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
            >
              Open HR
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {pendingLeaves.length === 0 ? (
              <p className="text-xs text-text-muted py-2">
                No pending leave requests requiring review.
              </p>
            ) : (
              <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle">
                {pendingLeaves.map((leave) => (
                  <div
                    key={leave.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-text-primary truncate">
                        {leave.employeeName}
                      </p>
                      <p className="text-[11px] text-text-muted">
                        {formatDate(leave.startDate)} → {formatDate(leave.endDate)}
                      </p>
                    </div>
                    <StatusBadge status={leave.leaveType} />
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Link
                href="/procurement"
                className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-muted/50 px-3 py-2.5 text-xs font-medium text-text-primary hover:border-accent/40 hover:bg-accent-soft transition-colors"
              >
                <ShoppingBag className="h-4 w-4 text-accent" />
                Create Purchase Order
              </Link>
              <Link
                href="/sales"
                className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-muted/50 px-3 py-2.5 text-xs font-medium text-text-primary hover:border-accent/40 hover:bg-accent-soft transition-colors"
              >
                <ShoppingCart className="h-4 w-4 text-accent" />
                Create Sales Order
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
