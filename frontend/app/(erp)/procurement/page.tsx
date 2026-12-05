"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  Plus,
  Trash2,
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
import { procurementApi } from "@/lib/api/procurement";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  ProductDto,
  PurchaseOrderDto,
  PurchaseOrderStatus,
  SupplierDto,
  WarehouseDto,
} from "@/lib/types/erp";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/utils/format";

type ProcTab = "orders" | "suppliers";

interface PoLineDraft {
  productId: string;
  quantityOrdered: string;
  unitCost: string;
}

export default function ProcurementPage() {
  const { hasAnyRole } = useAuth();
  const canManagePo = hasAnyRole("ProcurementManager");
  const canApprovePo = hasAnyRole("ProcurementManager", "FinanceManager");
  const canReceivePo = hasAnyRole("ProcurementManager", "InventoryManager");
  const toast = useToast();

  const [tab, setTab] = useState<ProcTab>("orders");

  // Lookups
  const [allSuppliers, setAllSuppliers] = useState<SupplierDto[]>([]);
  const [allWarehouses, setAllWarehouses] = useState<WarehouseDto[]>([]);
  const [allProducts, setAllProducts] = useState<ProductDto[]>([]);

  // Purchase Orders
  const [orders, setOrders] = useState<PurchaseOrderDto[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersTotalPages, setOrdersTotalPages] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersSearch, setOrdersSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PurchaseOrderStatus | "">("");
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  // Suppliers
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [supTotal, setSupTotal] = useState(0);
  const [supTotalPages, setSupTotalPages] = useState(1);
  const [supPage, setSupPage] = useState(1);
  const [supSearch, setSupSearch] = useState("");
  const [supLoading, setSupLoading] = useState(false);
  const [supError, setSupError] = useState<string | null>(null);

  // Selected PO Drawer
  const [selectedPo, setSelectedPo] = useState<PurchaseOrderDto | null>(null);
  const [actingPo, setActingPo] = useState(false);

  // Receive Goods Modal
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receiveQtys, setReceiveQtys] = useState<Record<string, string>>({});
  const [receiveNotes, setReceiveNotes] = useState("");
  const [receiving, setReceiving] = useState(false);

  // Create Supplier Modal
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supCode, setSupCode] = useState("");
  const [supName, setSupName] = useState("");
  const [supEmail, setSupEmail] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supAddress, setSupAddress] = useState("");
  const [supTerms, setSupTerms] = useState("30");
  const [savingSup, setSavingSup] = useState(false);

  // Create PO Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState("");
  const [poWarehouseId, setPoWarehouseId] = useState("");
  const [poExpectedDate, setPoExpectedDate] = useState("");
  const [poNotes, setPoNotes] = useState("");
  const [poLines, setPoLines] = useState<PoLineDraft[]>([
    { productId: "", quantityOrdered: "1", unitCost: "0" },
  ]);
  const [savingPo, setSavingPo] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [supRes, whRes, prodRes] = await Promise.all([
        procurementApi.listSuppliers({ page: 1, pageSize: 100 }),
        inventoryApi.listWarehouses({ page: 1, pageSize: 100 }),
        inventoryApi.listProducts({ page: 1, pageSize: 100 }),
      ]);
      setAllSuppliers(supRes.items);
      setAllWarehouses(whRes.items);
      setAllProducts(prodRes.items);
    } catch {
      // handled in primary loaders
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const res = await procurementApi.listPurchaseOrders({
        page: ordersPage,
        pageSize: 15,
        search: ordersSearch,
        status: statusFilter || undefined,
      });
      setOrders(res.items);
      setOrdersTotal(res.totalCount);
      setOrdersTotalPages(res.totalPages);
    } catch (err) {
      setOrdersError(extractErrorMessage(err));
    } finally {
      setOrdersLoading(false);
    }
  }, [ordersPage, ordersSearch, statusFilter]);

  const loadSuppliers = useCallback(async () => {
    setSupLoading(true);
    setSupError(null);
    try {
      const res = await procurementApi.listSuppliers({
        page: supPage,
        pageSize: 15,
        search: supSearch,
      });
      setSuppliers(res.items);
      setSupTotal(res.totalCount);
      setSupTotalPages(res.totalPages);
    } catch (err) {
      setSupError(extractErrorMessage(err));
    } finally {
      setSupLoading(false);
    }
  }, [supPage, supSearch]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadLookups();
    });
  }, [loadLookups]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "orders") void loadOrders();
      if (tab === "suppliers") void loadSuppliers();
    });
  }, [tab, loadOrders, loadSuppliers]);

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSup(true);
    try {
      await procurementApi.createSupplier({
        code: supCode,
        name: supName,
        email: supEmail,
        phone: supPhone || undefined,
        address: supAddress || undefined,
        paymentTermsDays: Number(supTerms),
      });
      toast.success("Supplier added", `${supName} registered.`);
      setSupplierModalOpen(false);
      setSupCode("");
      setSupName("");
      setSupEmail("");
      setSupPhone("");
      setSupAddress("");
      setSupTerms("30");
      await Promise.all([loadSuppliers(), loadLookups()]);
    } catch (err) {
      toast.error("Failed to create supplier", extractErrorMessage(err));
    } finally {
      setSavingSup(false);
    }
  };

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPo(true);
    try {
      const created = await procurementApi.createPurchaseOrder({
        supplierId: poSupplierId,
        warehouseId: poWarehouseId,
        expectedDateUtc: poExpectedDate ? new Date(poExpectedDate).toISOString() : null,
        notes: poNotes || undefined,
        lines: poLines.map((l) => ({
          productId: l.productId,
          quantityOrdered: Number(l.quantityOrdered),
          unitCost: Number(l.unitCost),
        })),
      });
      toast.success("Purchase Order created", `${created.orderNumber} saved as Draft.`);
      setPoModalOpen(false);
      setPoNotes("");
      setPoExpectedDate("");
      setPoLines([{ productId: "", quantityOrdered: "1", unitCost: "0" }]);
      await loadOrders();
    } catch (err) {
      toast.error("Failed to create Purchase Order", extractErrorMessage(err));
    } finally {
      setSavingPo(false);
    }
  };

  const handleApprovePo = async (po: PurchaseOrderDto) => {
    setActingPo(true);
    try {
      const updated = await procurementApi.approvePurchaseOrder(po.id);
      toast.success("PO Approved", `${updated.orderNumber} is ready to receive goods.`);
      setSelectedPo(updated);
      await loadOrders();
    } catch (err) {
      toast.error("Approval failed", extractErrorMessage(err));
    } finally {
      setActingPo(false);
    }
  };

  const handleCancelPo = async (po: PurchaseOrderDto) => {
    setActingPo(true);
    try {
      const updated = await procurementApi.cancelPurchaseOrder(po.id);
      toast.info("PO Cancelled", `${updated.orderNumber} cancelled.`);
      setSelectedPo(updated);
      await loadOrders();
    } catch (err) {
      toast.error("Cancellation failed", extractErrorMessage(err));
    } finally {
      setActingPo(false);
    }
  };

  const openReceiveModal = (po: PurchaseOrderDto) => {
    const defaults: Record<string, string> = {};
    for (const line of po.lines) {
      const remaining = Math.max(0, line.quantityOrdered - line.quantityReceived);
      defaults[line.id] = remaining > 0 ? String(remaining) : "0";
    }
    setReceiveQtys(defaults);
    setReceiveNotes("");
    setReceiveModalOpen(true);
  };

  const handleReceivePo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPo) return;
    const linesToReceive = selectedPo.lines
      .map((l) => ({
        purchaseOrderLineId: l.id,
        quantityReceived: Number(receiveQtys[l.id] || 0),
      }))
      .filter((l) => l.quantityReceived > 0);

    if (linesToReceive.length === 0) {
      toast.error("Nothing to receive", "Enter a quantity > 0 on at least one line.");
      return;
    }

    setReceiving(true);
    try {
      const updated = await procurementApi.receivePurchaseOrder(selectedPo.id, {
        lines: linesToReceive,
        notes: receiveNotes || undefined,
      });
      toast.success(
        "Goods received",
        `Inventory updated & GL journal posted for ${updated.orderNumber}.`
      );
      setSelectedPo(updated);
      setReceiveModalOpen(false);
      await loadOrders();
    } catch (err) {
      toast.error("Goods receipt failed", extractErrorMessage(err));
    } finally {
      setReceiving(false);
    }
  };

  const poTotalDraft = poLines.reduce(
    (sum, l) => sum + Number(l.quantityOrdered || 0) * Number(l.unitCost || 0),
    0
  );

  const orderColumns: DataColumn<PurchaseOrderDto>[] = [
    {
      key: "orderNumber",
      header: "PO Number",
      render: (po) => (
        <span className="font-mono text-xs font-semibold text-accent-text">
          {po.orderNumber}
        </span>
      ),
    },
    {
      key: "supplier",
      header: "Supplier",
      render: (po) => <span className="font-medium text-text-primary">{po.supplierName}</span>,
    },
    {
      key: "warehouse",
      header: "Destination",
      render: (po) => (
        <span className="font-mono text-xs text-text-secondary">{po.warehouseCode}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (po) => <StatusBadge status={po.status} />,
    },
    {
      key: "total",
      header: "Total",
      align: "right",
      render: (po) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(po.totalAmount)}
        </span>
      ),
    },
    {
      key: "orderDate",
      header: "Order Date",
      render: (po) => (
        <span className="text-xs text-text-muted">{formatDateTime(po.orderDateUtc)}</span>
      ),
    },
  ];

  const supplierColumns: DataColumn<SupplierDto>[] = [
    {
      key: "code",
      header: "Code",
      render: (s) => (
        <span className="font-mono text-xs font-semibold text-accent-text">{s.code}</span>
      ),
    },
    {
      key: "name",
      header: "Supplier",
      render: (s) => (
        <div>
          <p className="font-medium text-text-primary">{s.name}</p>
          <p className="text-xs text-text-muted">{s.email}</p>
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (s) => <span className="text-xs text-text-secondary">{s.phone || "—"}</span>,
    },
    {
      key: "terms",
      header: "Payment Terms",
      align: "right",
      render: (s) => (
        <span className="font-mono text-xs tabular-nums">Net {s.paymentTermsDays}d</span>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (s) => (
        <Badge tone={s.isActive ? "emerald" : "neutral"} dot>
          {s.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbound Supply"
        title="Procurement & Suppliers"
        description="Issue Purchase Orders, approve spend, receive warehouse deliveries, and post automatic Inventory/AP journals."
        actions={
          canManagePo && (
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setSupplierModalOpen(true)}
              >
                New Supplier
              </Button>
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => {
                  setPoSupplierId(allSuppliers[0]?.id ?? "");
                  setPoWarehouseId(allWarehouses[0]?.id ?? "");
                  setPoLines([
                    {
                      productId: allProducts[0]?.id ?? "",
                      quantityOrdered: "1",
                      unitCost: String(allProducts[0]?.unitCost ?? 0),
                    },
                  ]);
                  setPoModalOpen(true);
                }}
              >
                Create Purchase Order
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
            label: "Purchase Orders",
            count: ordersTotal || undefined,
            icon: <ClipboardList className="h-4 w-4" />,
          },
          {
            id: "suppliers",
            label: "Suppliers",
            count: supTotal || allSuppliers.length || undefined,
            icon: <Building className="h-4 w-4" />,
          },
        ]}
      />

      {tab === "orders" ? (
        <DataTable
          columns={orderColumns}
          data={orders}
          getRowKey={(po) => po.id}
          loading={ordersLoading}
          error={ordersError}
          onRowClick={(po) => setSelectedPo(po)}
          search={ordersSearch}
          onSearchChange={(v) => {
            setOrdersSearch(v);
            setOrdersPage(1);
          }}
          searchPlaceholder="Search PO number or supplier..."
          toolbarExtra={
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as PurchaseOrderStatus | "");
                setOrdersPage(1);
              }}
              className="h-8.5 w-44 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Draft">Draft</option>
              <option value="Approved">Approved</option>
              <option value="PartiallyReceived">Partially Received</option>
              <option value="Received">Received</option>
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
      ) : (
        <DataTable
          columns={supplierColumns}
          data={suppliers}
          getRowKey={(s) => s.id}
          loading={supLoading}
          error={supError}
          search={supSearch}
          onSearchChange={(v) => {
            setSupSearch(v);
            setSupPage(1);
          }}
          searchPlaceholder="Search supplier code or name..."
          onRefresh={() => void loadSuppliers()}
          page={supPage}
          totalPages={supTotalPages}
          totalCount={supTotal}
          pageSize={15}
          onPageChange={setSupPage}
        />
      )}

      {/* Purchase Order Detail Drawer */}
      <Drawer
        open={Boolean(selectedPo)}
        onClose={() => setSelectedPo(null)}
        title={selectedPo ? `Purchase Order ${selectedPo.orderNumber}` : ""}
        subtitle={
          selectedPo
            ? `${selectedPo.supplierName} → Warehouse ${selectedPo.warehouseCode}`
            : undefined
        }
        footer={
          selectedPo && (
            <div className="flex flex-wrap items-center justify-end gap-2 w-full">
              {selectedPo.status === "Draft" && canApprovePo && (
                <Button
                  size="sm"
                  variant="primary"
                  loading={actingPo}
                  leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleApprovePo(selectedPo)}
                >
                  Approve PO
                </Button>
              )}
              {(selectedPo.status === "Approved" ||
                selectedPo.status === "PartiallyReceived") &&
                canReceivePo && (
                  <Button
                    size="sm"
                    variant="success"
                    leftIcon={<PackageCheck className="h-3.5 w-3.5" />}
                    onClick={() => openReceiveModal(selectedPo)}
                  >
                    Receive Goods
                  </Button>
                )}
              {(selectedPo.status === "Draft" || selectedPo.status === "Approved") &&
                canManagePo && (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={actingPo}
                    leftIcon={<XCircle className="h-3.5 w-3.5" />}
                    onClick={() => void handleCancelPo(selectedPo)}
                  >
                    Cancel PO
                  </Button>
                )}
            </div>
          )
        }
      >
        {selectedPo && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-muted/50 p-4">
              <div>
                <p className="text-xs text-text-muted">Status</p>
                <div className="mt-1">
                  <StatusBadge status={selectedPo.status} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-text-muted">Order Total</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-text-primary tabular-nums">
                  {formatCurrency(selectedPo.totalAmount)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-border-subtle p-3">
                <span className="text-text-muted">Order Date</span>
                <p className="mt-0.5 font-medium text-text-primary">
                  {formatDateTime(selectedPo.orderDateUtc)}
                </p>
              </div>
              <div className="rounded-lg border border-border-subtle p-3">
                <span className="text-text-muted">Expected Delivery</span>
                <p className="mt-0.5 font-medium text-text-primary">
                  {selectedPo.expectedDateUtc
                    ? formatDateTime(selectedPo.expectedDateUtc)
                    : "Not specified"}
                </p>
              </div>
            </div>

            {selectedPo.notes && (
              <div className="rounded-lg border border-border-subtle p-3 text-xs">
                <span className="text-text-muted">Notes</span>
                <p className="mt-1 text-text-primary">{selectedPo.notes}</p>
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2.5">
                Line Items ({selectedPo.lines.length})
              </h4>
              <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle overflow-hidden">
                {selectedPo.lines.map((line) => {
                  const pct =
                    line.quantityOrdered > 0
                      ? Math.min(100, Math.round((line.quantityReceived / line.quantityOrdered) * 100))
                      : 0;
                  return (
                    <div key={line.id} className="p-3.5 space-y-2 bg-surface">
                      <div className="flex items-start justify-between gap-3">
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
                            {formatNumber(line.quantityOrdered)} × {formatCurrency(line.unitCost)}
                          </p>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-text-muted">
                          <span>
                            Received: {formatNumber(line.quantityReceived)} /{" "}
                            {formatNumber(line.quantityOrdered)}
                          </span>
                          <span className="font-mono">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Receive Goods Modal */}
      <Modal
        open={receiveModalOpen}
        onClose={() => setReceiveModalOpen(false)}
        title="Receive Purchase Order Goods"
        description="Receiving goods updates warehouse stock and posts Inventory Asset / AP journal entries."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setReceiveModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="receive-po-form" variant="success" loading={receiving}>
              Confirm Receipt
            </Button>
          </>
        }
      >
        {selectedPo && (
          <form id="receive-po-form" onSubmit={handleReceivePo} className="space-y-4">
            <div className="space-y-3">
              {selectedPo.lines.map((line) => {
                const remaining = Math.max(0, line.quantityOrdered - line.quantityReceived);
                return (
                  <div
                    key={line.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border-subtle p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-semibold text-accent-text">
                        {line.productSku}
                      </p>
                      <p className="text-sm font-medium text-text-primary truncate">
                        {line.productName}
                      </p>
                      <p className="text-xs text-text-muted">
                        Remaining: {formatNumber(remaining)}
                      </p>
                    </div>
                    <div className="w-32">
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        max={remaining}
                        disabled={remaining <= 0}
                        value={receiveQtys[line.id] ?? "0"}
                        onChange={(e) =>
                          setReceiveQtys((prev) => ({ ...prev, [line.id]: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <FormField label="Receiving Notes">
              <Input
                value={receiveNotes}
                onChange={(e) => setReceiveNotes(e.target.value)}
                placeholder="Packing slip # or inspection notes"
              />
            </FormField>
          </form>
        )}
      </Modal>

      {/* Create Supplier Modal */}
      <Modal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title="Create Supplier"
        footer={
          <>
            <Button variant="outline" onClick={() => setSupplierModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="supplier-form" loading={savingSup}>
              Create Supplier
            </Button>
          </>
        }
      >
        <form id="supplier-form" onSubmit={handleCreateSupplier} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Supplier Code" required>
              <Input
                required
                maxLength={30}
                value={supCode}
                onChange={(e) => setSupCode(e.target.value)}
                placeholder="SUP-001"
              />
            </FormField>
            <FormField label="Payment Terms (Days)" required>
              <Input
                type="number"
                min="0"
                max="365"
                required
                value={supTerms}
                onChange={(e) => setSupTerms(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Company Name" required>
            <Input
              required
              maxLength={200}
              value={supName}
              onChange={(e) => setSupName(e.target.value)}
              placeholder="Global Semiconductor Supply"
            />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Email" required>
              <Input
                type="email"
                required
                value={supEmail}
                onChange={(e) => setSupEmail(e.target.value)}
                placeholder="orders@supplier.com"
              />
            </FormField>
            <FormField label="Phone">
              <Input
                value={supPhone}
                onChange={(e) => setSupPhone(e.target.value)}
                placeholder="+1-555-0190"
              />
            </FormField>
          </div>
          <FormField label="Address">
            <Textarea
              value={supAddress}
              onChange={(e) => setSupAddress(e.target.value)}
              placeholder="Street, City, Country"
            />
          </FormField>
        </form>
      </Modal>

      {/* Create PO Modal */}
      <Modal
        open={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Create Purchase Order"
        description="Build a multi-line purchase order in Draft state."
        size="xl"
        footer={
          <>
            <span className="mr-auto text-xs font-medium text-text-secondary">
              Estimated Total:{" "}
              <span className="font-mono font-semibold text-text-primary">
                {formatCurrency(poTotalDraft)}
              </span>
            </span>
            <Button variant="outline" onClick={() => setPoModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="po-form" loading={savingPo}>
              Create Draft PO
            </Button>
          </>
        }
      >
        <form id="po-form" onSubmit={handleCreatePo} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField label="Supplier" required>
              <Select
                required
                value={poSupplierId}
                onChange={(e) => setPoSupplierId(e.target.value)}
              >
                <option value="">Select supplier...</option>
                {allSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Receiving Warehouse" required>
              <Select
                required
                value={poWarehouseId}
                onChange={(e) => setPoWarehouseId(e.target.value)}
              >
                <option value="">Select warehouse...</option>
                {allWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Expected Date">
              <Input
                type="date"
                value={poExpectedDate}
                onChange={(e) => setPoExpectedDate(e.target.value)}
              />
            </FormField>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Order Lines
              </label>
              <Button
                type="button"
                size="xs"
                variant="outline"
                leftIcon={<Plus className="h-3 w-3" />}
                onClick={() =>
                  setPoLines((prev) => [
                    ...prev,
                    {
                      productId: allProducts[0]?.id ?? "",
                      quantityOrdered: "1",
                      unitCost: String(allProducts[0]?.unitCost ?? 0),
                    },
                  ])
                }
              >
                Add Line
              </Button>
            </div>
            {poLines.map((line, idx) => (
              <div
                key={idx}
                className="grid grid-cols-12 gap-2 items-end rounded-xl border border-border-subtle p-3 bg-surface-muted/30"
              >
                <div className="col-span-12 sm:col-span-6">
                  <FormField label="Product" required>
                    <Select
                      required
                      value={line.productId}
                      onChange={(e) => {
                        const prod = allProducts.find((p) => p.id === e.target.value);
                        setPoLines((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? {
                                  ...item,
                                  productId: e.target.value,
                                  unitCost: prod ? String(prod.unitCost) : item.unitCost,
                                }
                              : item
                          )
                        );
                      }}
                    >
                      <option value="">Select product...</option>
                      {allProducts
                        .filter((p) => p.isActive)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku} — {p.name}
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
                      value={line.quantityOrdered}
                      onChange={(e) =>
                        setPoLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, quantityOrdered: e.target.value } : item
                          )
                        )
                      }
                    />
                  </FormField>
                </div>
                <div className="col-span-5 sm:col-span-3">
                  <FormField label="Unit Cost" required>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={line.unitCost}
                      onChange={(e) =>
                        setPoLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, unitCost: e.target.value } : item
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
                    disabled={poLines.length === 1}
                    onClick={() =>
                      setPoLines((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove line"
                  >
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <FormField label="Order Notes">
            <Input
              value={poNotes}
              onChange={(e) => setPoNotes(e.target.value)}
              placeholder="Optional delivery or vendor instructions"
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
