"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  FileText,
  PackageCheck,
  Plus,
  ShoppingCart,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/erp/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataColumn } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/drawer";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { extractErrorMessage } from "@/lib/api/client";
import { inventoryApi } from "@/lib/api/inventory";
import { salesApi } from "@/lib/api/sales";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  CustomerDto,
  InvoiceDto,
  InvoiceStatus,
  PaymentMethod,
  ProductDto,
  SalesOrderDto,
  SalesOrderStatus,
  WarehouseDto,
} from "@/lib/types/erp";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/utils/format";

type SalesTab = "orders" | "invoices" | "customers";

interface SoLineDraft {
  productId: string;
  quantity: string;
  unitPriceOverride: string;
}

export default function SalesPage() {
  const { hasAnyRole } = useAuth();
  const canManageSales = hasAnyRole("SalesManager");
  const canFulfill = hasAnyRole("SalesManager", "InventoryManager");
  const canRecordPayment = hasAnyRole("SalesManager", "FinanceManager");
  const toast = useToast();

  const [tab, setTab] = useState<SalesTab>("orders");

  // Lookups
  const [allCustomers, setAllCustomers] = useState<CustomerDto[]>([]);
  const [allWarehouses, setAllWarehouses] = useState<WarehouseDto[]>([]);
  const [allProducts, setAllProducts] = useState<ProductDto[]>([]);

  // Sales Orders
  const [orders, setOrders] = useState<SalesOrderDto[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersSearch, setOrdersSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState<SalesOrderStatus | "">("");
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Invoices
  const [invoices, setInvoices] = useState<InvoiceDto[]>([]);
  const [invTotal, setInvTotal] = useState(0);
  const [invTotalPages, setInvTotalPages] = useState(1);
  const [invPage, setInvPage] = useState(1);
  const [invSearch, setInvSearch] = useState("");
  const [invStatus, setInvStatus] = useState<InvoiceStatus | "">("");
  const [invLoading, setInvLoading] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);

  // Customers
  const [customers, setCustomers] = useState<CustomerDto[]>([]);
  const [custTotal, setCustTotal] = useState(0);
  const [custTotalPages, setCustTotalPages] = useState(1);
  const [custPage, setCustPage] = useState(1);
  const [custSearch, setCustSearch] = useState("");
  const [custLoading, setCustLoading] = useState(false);
  const [custError, setCustError] = useState<string | null>(null);

  // Selected Drawers
  const [selectedOrder, setSelectedOrder] = useState<SalesOrderDto | null>(null);
  const [actingOrder, setActingOrder] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDto | null>(null);

  // Fulfill Modal
  const [fulfillOpen, setFulfillOpen] = useState(false);
  const [taxRate, setTaxRate] = useState("8.25");
  const [dueDays, setDueDays] = useState("30");
  const [fulfilling, setFulfilling] = useState(false);

  // Record Payment Modal
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("BankTransfer");
  const [payRef, setPayRef] = useState("");
  const [paying, setPaying] = useState(false);

  // Create Customer Modal
  const [custModalOpen, setCustModalOpen] = useState(false);
  const [custCode, setCustCode] = useState("");
  const [custName, setCustName] = useState("");
  const [custEmail, setCustEmail] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [custAddress, setCustAddress] = useState("");
  const [custCredit, setCustCredit] = useState("50000");
  const [savingCust, setSavingCust] = useState(false);

  // Create SO Modal
  const [soModalOpen, setSoModalOpen] = useState(false);
  const [soCustomerId, setSoCustomerId] = useState("");
  const [soWarehouseId, setSoWarehouseId] = useState("");
  const [soNotes, setSoNotes] = useState("");
  const [soLines, setSoLines] = useState<SoLineDraft[]>([
    { productId: "", quantity: "1", unitPriceOverride: "" },
  ]);
  const [savingSo, setSavingSo] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [cRes, wRes, pRes] = await Promise.all([
        salesApi.listCustomers({ page: 1, pageSize: 100 }),
        inventoryApi.listWarehouses({ page: 1, pageSize: 100 }),
        inventoryApi.listProducts({ page: 1, pageSize: 100 }),
      ]);
      setAllCustomers(cRes.items);
      setAllWarehouses(wRes.items);
      setAllProducts(pRes.items);
    } catch {
      // handled in tabs
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await salesApi.listSalesOrders({
        page: ordersPage,
        pageSize: 15,
        search: ordersSearch,
        status: orderStatus || undefined,
      });
      setOrders(res.items);
      setOrdersTotal(res.totalCount);
      setOrdersTotalPages(res.totalPages);
    } catch (err) {
      setOrdersError(extractErrorMessage(err));
    } finally {
      setOrdersLoading(false);
    }
  }, [ordersPage, ordersSearch, orderStatus]);

  const loadInvoices = useCallback(async () => {
    setInvLoading(true);
    setInvError(null);
    try {
      const res = await salesApi.listInvoices({
        page: invPage,
        pageSize: 15,
        search: invSearch,
        status: invStatus || undefined,
      });
      setInvoices(res.items);
      setInvTotal(res.totalCount);
      setInvTotalPages(res.totalPages);
    } catch (err) {
      setInvError(extractErrorMessage(err));
    } finally {
      setInvLoading(false);
    }
  }, [invPage, invSearch, invStatus]);

  const loadCustomers = useCallback(async () => {
    setCustLoading(true);
    setCustError(null);
    try {
      const res = await salesApi.listCustomers({
        page: custPage,
        pageSize: 15,
        search: custSearch,
      });
      setCustomers(res.items);
      setCustTotal(res.totalCount);
      setCustTotalPages(res.totalPages);
    } catch (err) {
      setCustError(extractErrorMessage(err));
    } finally {
      setCustLoading(false);
    }
  }, [custPage, custSearch]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadLookups();
    });
  }, [loadLookups]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "orders") void loadOrders();
      if (tab === "invoices") void loadInvoices();
      if (tab === "customers") void loadCustomers();
    });
  }, [tab, loadOrders, loadInvoices, loadCustomers]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCust(true);
    try {
      await salesApi.createCustomer({
        code: custCode,
        name: custName,
        email: custEmail,
        phone: custPhone || undefined,
        billingAddress: custAddress || undefined,
        creditLimit: Number(custCredit),
      });
      toast.success("Customer created", `${custName} added.`);
      setCustModalOpen(false);
      setCustCode("");
      setCustName("");
      setCustEmail("");
      setCustPhone("");
      setCustAddress("");
      setCustCredit("50000");
      await Promise.all([loadCustomers(), loadLookups()]);
    } catch (err) {
      toast.error("Failed to create customer", extractErrorMessage(err));
    } finally {
      setSavingCust(false);
    }
  };

  const handleCreateSo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSo(true);
    try {
      const created = await salesApi.createSalesOrder({
        customerId: soCustomerId,
        warehouseId: soWarehouseId,
        notes: soNotes || undefined,
        lines: soLines.map((l) => ({
          productId: l.productId,
          quantity: Number(l.quantity),
          unitPriceOverride: l.unitPriceOverride ? Number(l.unitPriceOverride) : null,
        })),
      });
      toast.success("Sales Order created", `${created.orderNumber} saved as Draft.`);
      setSoModalOpen(false);
      setSoNotes("");
      setSoLines([{ productId: "", quantity: "1", unitPriceOverride: "" }]);
      await loadOrders();
    } catch (err) {
      toast.error("Failed to create Sales Order", extractErrorMessage(err));
    } finally {
      setSavingSo(false);
    }
  };

  const handleConfirmSo = async (so: SalesOrderDto) => {
    setActingOrder(true);
    try {
      const updated = await salesApi.confirmSalesOrder(so.id);
      toast.success(
        "Order Confirmed",
        `Credit check passed and stock reserved for ${updated.orderNumber}.`
      );
      setSelectedOrder(updated);
      await loadOrders();
    } catch (err) {
      toast.error("Confirmation failed", extractErrorMessage(err));
    } finally {
      setActingOrder(false);
    }
  };

  const handleCancelSo = async (so: SalesOrderDto) => {
    setActingOrder(true);
    try {
      const updated = await salesApi.cancelSalesOrder(so.id);
      toast.info("Order Cancelled", `${updated.orderNumber} cancelled.`);
      setSelectedOrder(updated);
      await loadOrders();
    } catch (err) {
      toast.error("Cancellation failed", extractErrorMessage(err));
    } finally {
      setActingOrder(false);
    }
  };

  const handleFulfillSo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setFulfilling(true);
    try {
      const invoice = await salesApi.fulfillSalesOrder(selectedOrder.id, {
        taxRatePercent: Number(taxRate),
        paymentDueDays: Number(dueDays),
      });
      toast.success(
        "Order Fulfilled & Invoiced",
        `Generated ${invoice.invoiceNumber} and posted AR/COGS journals.`
      );
      setFulfillOpen(false);
      setSelectedOrder(null);
      setSelectedInvoice(invoice);
      setTab("invoices");
      await Promise.all([loadOrders(), loadInvoices()]);
    } catch (err) {
      toast.error("Fulfillment failed", extractErrorMessage(err));
    } finally {
      setFulfilling(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice) return;
    setPaying(true);
    try {
      const updated = await salesApi.recordPayment(selectedInvoice.id, {
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef || undefined,
      });
      toast.success(
        "Payment Recorded",
        `Applied ${formatCurrency(Number(payAmount))} to ${updated.invoiceNumber}.`
      );
      setSelectedInvoice(updated);
      setPaymentOpen(false);
      setPayAmount("");
      setPayRef("");
      await loadInvoices();
    } catch (err) {
      toast.error("Payment failed", extractErrorMessage(err));
    } finally {
      setPaying(false);
    }
  };

  const openLinkedInvoice = async (invoiceId: string) => {
    try {
      const inv = await salesApi.getInvoice(invoiceId);
      setSelectedOrder(null);
      setSelectedInvoice(inv);
    } catch (err) {
      toast.error("Could not load invoice", extractErrorMessage(err));
    }
  };

  const soDraftTotal = soLines.reduce((sum, l) => {
    const prod = allProducts.find((p) => p.id === l.productId);
    const price = l.unitPriceOverride ? Number(l.unitPriceOverride) : prod?.unitPrice ?? 0;
    return sum + Number(l.quantity || 0) * price;
  }, 0);

  const orderColumns: DataColumn<SalesOrderDto>[] = [
    {
      key: "orderNumber",
      header: "Order #",
      render: (so) => (
        <span className="font-mono text-xs font-semibold text-accent-text">
          {so.orderNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (so) => <span className="font-medium text-text-primary">{so.customerName}</span>,
    },
    {
      key: "warehouse",
      header: "Warehouse",
      render: (so) => (
        <span className="font-mono text-xs text-text-secondary">{so.warehouseCode}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (so) => <StatusBadge status={so.status} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (so) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(so.totalAmount)}
        </span>
      ),
    },
    {
      key: "date",
      header: "Order Date",
      render: (so) => (
        <span className="text-xs text-text-muted">{formatDateTime(so.orderDateUtc)}</span>
      ),
    },
  ];

  const invoiceColumns: DataColumn<InvoiceDto>[] = [
    {
      key: "invoiceNumber",
      header: "Invoice #",
      render: (inv) => (
        <div>
          <span className="font-mono text-xs font-semibold text-accent-text">
            {inv.invoiceNumber}
          </span>
          <p className="text-[11px] font-mono text-text-muted">{inv.salesOrderNumber}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (inv) => <span className="font-medium text-text-primary">{inv.customerName}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (inv) => (
        <span className="font-mono tabular-nums">{formatCurrency(inv.totalAmount)}</span>
      ),
    },
    {
      key: "balanceDue",
      header: "Balance Due",
      align: "right",
      render: (inv) => (
        <span
          className={
            inv.balanceDue > 0
              ? "font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums"
              : "font-mono text-emerald-600 dark:text-emerald-400 tabular-nums"
          }
        >
          {formatCurrency(inv.balanceDue)}
        </span>
      ),
    },
    {
      key: "dueDate",
      header: "Due Date",
      render: (inv) => (
        <span className="text-xs text-text-muted">{formatDateTime(inv.dueDateUtc)}</span>
      ),
    },
  ];

  const customerColumns: DataColumn<CustomerDto>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => (
        <span className="font-mono text-xs font-semibold text-accent-text">{c.code}</span>
      ),
    },
    {
      key: "name",
      header: "Customer",
      render: (c) => (
        <div>
          <p className="font-medium text-text-primary">{c.name}</p>
          <p className="text-xs text-text-muted">{c.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (c) => <span className="text-xs text-text-secondary">{c.phone || "—"}</span>,
    },
    {
      key: "creditLimit",
      header: "Credit Limit",
      align: "right",
      render: (c) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(c.creditLimit)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => (
        <Badge tone={c.isActive ? "emerald" : "neutral"} dot>
          {c.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Order-to-Cash"
        title="Sales, Customers & Invoicing"
        description="Manage customer credit limits, confirm sales orders with stock reservation, fulfill invoices, and record payments."
        actions={
          canManageSales && (
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                onClick={() => setCustModalOpen(true)}
              >
                New Customer
              </Button>
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setSoCustomerId(allCustomers[0]?.id ?? "");
                  setSoWarehouseId(allWarehouses[0]?.id ?? "");
                  setSoLines([
                    {
                      productId: allProducts[0]?.id ?? "",
                      quantity: "1",
                      unitPriceOverride: "",
                    },
                  ]);
                  setSoModalOpen(true);
                }}
              >
                Create Sales Order
              </Button>
            </>
          )
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            id: "orders",
            label: "Sales Orders",
            count: ordersTotal || undefined,
            icon: <ShoppingCart className="h-4 w-4" />,
          },
          {
            id: "invoices",
            label: "Invoices & Payments",
            count: invTotal || undefined,
            icon: <FileText className="h-4 w-4" />,
          },
          {
            id: "customers",
            label: "Customers",
            count: custTotal || allCustomers.length || undefined,
            icon: <Users className="h-4 w-4" />,
          },
        ]}
      />

      {tab === "orders" && (
        <DataTable
          columns={orderColumns}
          data={orders}
          getRowKey={(so) => so.id}
          loading={ordersLoading}
          error={ordersError}
          onRowClick={(so) => setSelectedOrder(so)}
          search={ordersSearch}
          onSearchChange={(v) => {
            setOrdersSearch(v);
            setOrdersPage(1);
          }}
          searchPlaceholder="Search order # or customer..."
          toolbarExtra={
            <Select
              value={orderStatus}
              onChange={(e) => {
                setOrderStatus(e.target.value as SalesOrderStatus | "");
                setOrdersPage(1);
              }}
              className="h-8.5 w-40 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Fulfilled">Fulfilled</option>
              <option value="Cancelled">Cancelled</option>
            </Select>
          }
          onRefresh={() => void loadOrders()}
          page={ordersPage}
          totalPages={ordersTotalPages}
          totalCount={ordersTotal}
          pageSize={15}
          onPageChange={setOrdersPage}
        />
      )}

      {tab === "invoices" && (
        <DataTable
          columns={invoiceColumns}
          data={invoices}
          getRowKey={(i) => i.id}
          loading={invLoading}
          error={invError}
          onRowClick={(i) => setSelectedInvoice(i)}
          search={invSearch}
          onSearchChange={(v) => {
            setInvSearch(v);
            setInvPage(1);
          }}
          searchPlaceholder="Search invoice # or customer..."
          toolbarExtra={
            <Select
              value={invStatus}
              onChange={(e) => {
                setInvStatus(e.target.value as InvoiceStatus | "");
                setInvPage(1);
              }}
              className="h-8.5 w-44 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Issued">Issued</option>
              <option value="PartiallyPaid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Overdue">Overdue</option>
              <option value="Void">Void</option>
            </Select>
          }
          onRefresh={() => void loadInvoices()}
          page={invPage}
          totalPages={invTotalPages}
          totalCount={invTotal}
          pageSize={15}
          onPageChange={setInvPage}
        />
      )}

      {tab === "customers" && (
        <DataTable
          columns={customerColumns}
          data={customers}
          getRowKey={(c) => c.id}
          loading={custLoading}
          error={custError}
          search={custSearch}
          onSearchChange={(v) => {
            setCustSearch(v);
            setCustPage(1);
          }}
          searchPlaceholder="Search customer code or name..."
          onRefresh={() => void loadCustomers()}
          page={custPage}
          totalPages={custTotalPages}
          totalCount={custTotal}
          pageSize={15}
          onPageChange={setCustPage}
        />
      )}

      {/* Sales Order Drawer */}
      <Drawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Sales Order ${selectedOrder.orderNumber}` : ""}
        subtitle={
          selectedOrder
            ? `${selectedOrder.customerName} • Warehouse ${selectedOrder.warehouseCode}`
            : undefined
        }
        footer={
          selectedOrder && (
            <div className="flex flex-wrap items-center justify-end gap-2 w-full">
              {selectedOrder.invoiceId && (
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() => void openLinkedInvoice(selectedOrder.invoiceId!)}
                >
                  View Invoice
                </Button>
              )}
              {selectedOrder.status === "Draft" && canManageSales && (
                <Button
                  size="sm"
                  variant="primary"
                  loading={actingOrder}
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleConfirmSo(selectedOrder)}
                >
                  Confirm & Reserve Stock
                </Button>
              )}
              {selectedOrder.status === "Confirmed" && canFulfill && (
                <Button
                  size="sm"
                  variant="success"
                  leftIcon={<PackageCheck className="h-3.5 w-3.5" />}
                  onClick={() => setFulfillOpen(true)}
                >
                  Fulfill & Invoice
                </Button>
              )}
              {(selectedOrder.status === "Draft" ||
                selectedOrder.status === "Confirmed") &&
                canManageSales && (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={actingOrder}
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                    onClick={() => void handleCancelSo(selectedOrder)}
                  >
                    Cancel Order
                  </Button>
                )}
            </div>
          )
        }
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-muted/50 p-4">
              <div>
                <p className="text-xs text-text-muted">Order Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedOrder.status} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-text-muted">Subtotal</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-text-primary tabular-nums">
                  {formatCurrency(selectedOrder.totalAmount)}
                </p>
              </div>
            </div>

            {selectedOrder.notes && (
              <div className="rounded-lg border border-border-subtle p-3 text-xs">
                <span className="text-text-muted">Notes</span>
                <p className="mt-1 text-text-primary">{selectedOrder.notes}</p>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2.5">
                Order Lines ({selectedOrder.lines.length})
              </h4>
              <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
                {selectedOrder.lines.map((line) => (
                  <div
                    key={line.id}
                    className="flex items-center justify-between gap-3 p-3.5 bg-surface"
                  >
                    <div>
                      <span className="font-mono text-xs font-semibold text-accent-text">
                        {line.productSku}
                      </span>
                      <p className="text-sm font-medium text-text-primary">
                        {line.productName}
                      </p>
                    </div>
                    <div className="text-right font-mono text-xs">
                      <p className="font-semibold text-text-primary">
                        {formatCurrency(line.lineTotal)}
                      </p>
                      <p className="text-text-muted">
                        {formatNumber(line.quantity)} × {formatCurrency(line.unitPrice)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Invoice Detail Drawer */}
      <Drawer
        open={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice ? `Invoice ${selectedInvoice.invoiceNumber}` : ""}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.customerName} • Order ${selectedInvoice.salesOrderNumber}`
            : undefined
        }
        footer={
          selectedInvoice &&
          selectedInvoice.balanceDue > 0 &&
          selectedInvoice.status !== "Void" &&
          canRecordPayment && (
            <Button
              size="sm"
              variant="success"
              leftIcon={<CreditCard className="h-3.5 w-3.5" />}
              onClick={() => {
                setPayAmount(String(selectedInvoice.balanceDue));
                setPaymentOpen(true);
              }}
            >
              Record Payment
            </Button>
          )
        }
      >
        {selectedInvoice && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border-subtle bg-surface-muted/50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <StatusBadge status={selectedInvoice.status} />
                <span className="text-xs text-text-muted">
                  Due {formatDateTime(selectedInvoice.dueDateUtc)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border-subtle text-xs">
                <div>
                  <span className="text-text-muted">Subtotal</span>
                  <p className="font-mono font-medium text-text-primary">
                    {formatCurrency(selectedInvoice.subTotal)}
                  </p>
                </div>
                <div>
                  <span className="text-text-muted">Tax</span>
                  <p className="font-mono font-medium text-text-primary">
                    {formatCurrency(selectedInvoice.taxAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-text-muted">Total Billed</span>
                  <p className="font-mono font-semibold text-text-primary">
                    {formatCurrency(selectedInvoice.totalAmount)}
                  </p>
                </div>
                <div>
                  <span className="text-text-muted">Balance Due</span>
                  <p className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                    {formatCurrency(selectedInvoice.balanceDue)}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2.5">
                Payment History ({selectedInvoice.payments.length})
              </h4>
              {selectedInvoice.payments.length === 0 ? (
                <p className="rounded-xl border border-border-subtle p-4 text-center text-xs text-text-muted">
                  No payments recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
                  {selectedInvoice.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-3.5 bg-surface text-xs"
                    >
                      <div>
                        <StatusBadge status={p.method} />
                        <p className="mt-1 text-text-muted">
                          {formatDateTime(p.paymentDateUtc)}
                          {p.reference ? ` • Ref: ${p.reference}` : ""}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                        +{formatCurrency(p.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Fulfill Sales Order Modal */}
      <Modal
        open={fulfillOpen}
        onClose={() => setFulfillOpen(false)}
        title="Fulfill Sales Order & Generate Invoice"
        description="Deducts reserved stock, issues an invoice, and posts AR/Revenue/COGS GL journals."
        footer={
          <>
            <Button variant="outline" onClick={() => setFulfillOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="fulfill-form" variant="success" loading={fulfilling}>
              Fulfill & Issue Invoice
            </Button>
          </>
        }
      >
        <form id="fulfill-form" onSubmit={handleFulfillSo} className="space-y-4">
          <FormField label="Tax Rate (%)" required>
            <Input
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              value={taxRate}
              onChange={(e) => setTaxRate(e.target.value)}
            />
          </FormField>
          <FormField label="Payment Due (Days)" required>
            <Input
              type="number"
              min="0"
              max="365"
              required
              value={dueDays}
              onChange={(e) => setDueDays(e.target.value)}
            />
          </FormField>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        title="Record Customer Payment"
        description="Settles Accounts Receivable and debits Cash & Bank (Account 1000)."
        footer={
          <>
            <Button variant="outline" onClick={() => setPaymentOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="payment-form" variant="success" loading={paying}>
              Post Payment
            </Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handleRecordPayment} className="space-y-4">
          <FormField label="Payment Amount" required>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              max={selectedInvoice?.balanceDue}
              required
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
            />
          </FormField>
          <FormField label="Payment Method" required>
            <Select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            >
              <option value="BankTransfer">Bank Transfer</option>
              <option value="Card">Card</option>
              <option value="Cash">Cash</option>
            </Select>
          </FormField>
          <FormField label="Reference / Transaction ID">
            <Input
              value={payRef}
              onChange={(e) => setPayRef(e.target.value)}
              placeholder="WIRE-90412"
            />
          </FormField>
        </form>
      </Modal>

      {/* Create Customer Modal */}
      <Modal
        open={custModalOpen}
        onClose={() => setCustModalOpen(false)}
        title="Create Customer"
        footer={
          <>
            <Button variant="outline" onClick={() => setCustModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="customer-form" loading={savingCust}>
              Create Customer
            </Button>
          </>
        }
      >
        <form id="customer-form" onSubmit={handleCreateCustomer} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Customer Code" required>
              <Input
                required
                maxLength={30}
                value={custCode}
                onChange={(e) => setCustCode(e.target.value)}
                placeholder="CUST-001"
              />
            </FormField>
            <FormField label="Credit Limit" required>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={custCredit}
                onChange={(e) => setCustCredit(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Customer Name" required>
            <Input
              required
              maxLength={200}
              value={custName}
              onChange={(e) => setCustName(e.target.value)}
              placeholder="Acme Retail Group"
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Email" required>
              <Input
                type="email"
                required
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder="ap@acmeretail.com"
              />
            </FormField>
            <FormField label="Phone">
              <Input
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="+1-555-0142"
              />
            </FormField>
          </div>
          <FormField label="Billing Address">
            <Textarea
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              placeholder="Billing street, city, postal code"
            />
          </FormField>
        </form>
      </Modal>

      {/* Create Sales Order Modal */}
      <Modal
        open={soModalOpen}
        onClose={() => setSoModalOpen(false)}
        title="Create Sales Order"
        description="Build a new customer sales order in Draft state."
        size="xl"
        footer={
          <>
            <span className="mr-auto text-xs font-medium text-text-secondary">
              Order Subtotal:{" "}
              <span className="font-mono font-semibold text-text-primary">
                {formatCurrency(soDraftTotal)}
              </span>
            </span>
            <Button variant="outline" onClick={() => setSoModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="so-form" loading={savingSo}>
              Create Draft Order
            </Button>
          </>
        }
      >
        <form id="so-form" onSubmit={handleCreateSo} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Customer" required>
              <Select
                required
                value={soCustomerId}
                onChange={(e) => setSoCustomerId(e.target.value)}
              >
                <option value="">Select customer...</option>
                {allCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Fulfillment Warehouse" required>
              <Select
                required
                value={soWarehouseId}
                onChange={(e) => setSoWarehouseId(e.target.value)}
              >
                <option value="">Select warehouse...</option>
                {allWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Order Line Items
              </label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                leftIcon={<Plus className="h-3 w-3" />}
                onClick={() =>
                  setSoLines((prev) => [
                    ...prev,
                    { productId: allProducts[0]?.id ?? "", quantity: "1", unitPriceOverride: "" },
                  ])
                }
              >
                Add Line
              </Button>
            </div>
            {soLines.map((line, idx) => {
              const prod = allProducts.find((p) => p.id === line.productId);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-end rounded-xl border border-border-subtle p-3 bg-surface-muted/30"
                >
                  <div className="col-span-12 sm:col-span-6">
                    <FormField label="Product" required>
                      <Select
                        required
                        value={line.productId}
                        onChange={(e) =>
                          setSoLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, productId: e.target.value } : item
                            )
                          )
                        }
                      >
                        <option value="">Select product...</option>
                        {allProducts
                          .filter((p) => p.isActive)
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.sku} — {p.name} ({formatCurrency(p.unitPrice)})
                            </option>
                          ))}
                      </Select>
                    </FormField>
                  </div>
                  <div className="col-span-5 sm:col-span-2">
                    <FormField label="Qty" required>
                      <Input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={line.quantity}
                        onChange={(e) =>
                          setSoLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, quantity: e.target.value } : item
                            )
                          )
                        }
                      />
                    </FormField>
                  </div>
                  <div className="col-span-5 sm:col-span-3">
                    <FormField
                      label="Price Override"
                      hint={prod ? `Default: ${formatCurrency(prod.unitPrice)}` : undefined}
                    >
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="Catalog price"
                        value={line.unitPriceOverride}
                        onChange={(e) =>
                          setSoLines((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, unitPriceOverride: e.target.value } : item
                            )
                          )
                        }
                      />
                    </FormField>
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={soLines.length === 1}
                      onClick={() =>
                        setSoLines((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove line"
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <FormField label="Order Notes">
            <Input
              value={soNotes}
              onChange={(e) => setSoNotes(e.target.value)}
              placeholder="Shipping priority or customer PO reference"
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
