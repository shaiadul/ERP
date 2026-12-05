"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Boxes,
  Edit3,
  History,
  Package,
  Plus,
  SlidersHorizontal,
  Warehouse,
} from "lucide-react";
import { StatusBadge } from "@/components/erp/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataColumn } from "@/components/ui/data-table";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { extractErrorMessage } from "@/lib/api/client";
import { inventoryApi } from "@/lib/api/inventory";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  ProductDto,
  StockLevelDto,
  StockMovementDto,
  WarehouseDto,
} from "@/lib/types/erp";
import { formatCurrency, formatDateTime, formatNumber } from "@/lib/utils/format";

type InventoryTab = "stock" | "products" | "warehouses" | "movements";

export default function InventoryPage() {
  const { hasAnyRole } = useAuth();
  const canManage = hasAnyRole("InventoryManager");
  const toast = useToast();

  const [tab, setTab] = useState<InventoryTab>("stock");

  // Lookup lists for dropdowns
  const [allWarehouses, setAllWarehouses] = useState<WarehouseDto[]>([]);
  const [allProducts, setAllProducts] = useState<ProductDto[]>([]);

  // Stock Levels state
  const [stock, setStock] = useState<StockLevelDto[]>([]);
  const [stockTotal, setStockTotal] = useState(0);
  const [stockTotalPages, setStockTotalPages] = useState(1);
  const [stockPage, setStockPage] = useState(1);
  const [stockSearch, setStockSearch] = useState("");
  const [stockWarehouseId, setStockWarehouseId] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [stockLoading, setStockLoading] = useState(true);
  const [stockError, setStockError] = useState<string | null>(null);

  // Products state
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsTotalPages, setProductsTotalPages] = useState(1);
  const [productsPage, setProductsPage] = useState(1);
  const [productsSearch, setProductsSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);

  // Warehouses state
  const [warehouses, setWarehouses] = useState<WarehouseDto[]>([]);
  const [whTotal, setWhTotal] = useState(0);
  const [whTotalPages, setWhTotalPages] = useState(1);
  const [whPage, setWhPage] = useState(1);
  const [whSearch, setWhSearch] = useState("");
  const [whLoading, setWhLoading] = useState(false);
  const [whError, setWhError] = useState<string | null>(null);

  // Movements state
  const [movements, setMovements] = useState<StockMovementDto[]>([]);
  const [movTotal, setMovTotal] = useState(0);
  const [movTotalPages, setMovTotalPages] = useState(1);
  const [movPage, setMovPage] = useState(1);
  const [movProductId, setMovProductId] = useState("");
  const [movLoading, setMovLoading] = useState(false);
  const [movError, setMovError] = useState<string | null>(null);

  // Modals
  const [warehouseModalOpen, setWarehouseModalOpen] = useState(false);
  const [whCode, setWhCode] = useState("");
  const [whName, setWhName] = useState("");
  const [whLocation, setWhLocation] = useState("");
  const [savingWh, setSavingWh] = useState(false);

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDto | null>(null);
  const [prodSku, setProdSku] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodCategory, setProdCategory] = useState("");
  const [prodUom, setProdUom] = useState("EA");
  const [prodCost, setProdCost] = useState("0");
  const [prodPrice, setProdPrice] = useState("0");
  const [prodReorder, setProdReorder] = useState("10");
  const [prodActive, setProdActive] = useState(true);
  const [savingProd, setSavingProd] = useState(false);

  const [adjustOpen, setAdjustOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState("");
  const [adjWarehouseId, setAdjWarehouseId] = useState("");
  const [adjDelta, setAdjDelta] = useState("");
  const [adjNotes, setAdjNotes] = useState("");
  const [savingAdj, setSavingAdj] = useState(false);

  const [transferOpen, setTransferOpen] = useState(false);
  const [trProductId, setTrProductId] = useState("");
  const [trFromId, setTrFromId] = useState("");
  const [trToId, setTrToId] = useState("");
  const [trQty, setTrQty] = useState("");
  const [trNotes, setTrNotes] = useState("");
  const [savingTr, setSavingTr] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const [whRes, prRes] = await Promise.all([
        inventoryApi.listWarehouses({ page: 1, pageSize: 100 }),
        inventoryApi.listProducts({ page: 1, pageSize: 100 }),
      ]);
      setAllWarehouses(whRes.items);
      setAllProducts(prRes.items);
    } catch {
      // handled in primary table loaders
    }
  }, []);

  const loadStock = useCallback(async () => {
    setStockLoading(true);
    setStockError(null);
    try {
      const res = await inventoryApi.listStockLevels({
        page: stockPage,
        pageSize: 15,
        search: stockSearch,
        warehouseId: stockWarehouseId || undefined,
        lowStockOnly,
      });
      setStock(res.items);
      setStockTotal(res.totalCount);
      setStockTotalPages(res.totalPages);
    } catch (err) {
      setStockError(extractErrorMessage(err));
    } finally {
      setStockLoading(false);
    }
  }, [stockPage, stockSearch, stockWarehouseId, lowStockOnly]);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const res = await inventoryApi.listProducts({
        page: productsPage,
        pageSize: 15,
        search: productsSearch,
        category: categoryFilter || undefined,
      });
      setProducts(res.items);
      setProductsTotal(res.totalCount);
      setProductsTotalPages(res.totalPages);
    } catch (err) {
      setProductsError(extractErrorMessage(err));
    } finally {
      setProductsLoading(false);
    }
  }, [productsPage, productsSearch, categoryFilter]);

  const loadWarehouses = useCallback(async () => {
    setWhLoading(true);
    setWhError(null);
    try {
      const res = await inventoryApi.listWarehouses({
        page: whPage,
        pageSize: 15,
        search: whSearch,
      });
      setWarehouses(res.items);
      setWhTotal(res.totalCount);
      setWhTotalPages(res.totalPages);
    } catch (err) {
      setWhError(extractErrorMessage(err));
    } finally {
      setWhLoading(false);
    }
  }, [whPage, whSearch]);

  const loadMovements = useCallback(async () => {
    setMovLoading(true);
    setMovError(null);
    try {
      const res = await inventoryApi.listMovements({
        page: movPage,
        pageSize: 20,
        productId: movProductId || undefined,
      });
      setMovements(res.items);
      setMovTotal(res.totalCount);
      setMovTotalPages(res.totalPages);
    } catch (err) {
      setMovError(extractErrorMessage(err));
    } finally {
      setMovLoading(false);
    }
  }, [movPage, movProductId]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadLookups();
    });
  }, [loadLookups]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "stock") void loadStock();
      if (tab === "products") void loadProducts();
      if (tab === "warehouses") void loadWarehouses();
      if (tab === "movements") void loadMovements();
    });
  }, [tab, loadStock, loadProducts, loadWarehouses, loadMovements]);

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProdSku("");
    setProdName("");
    setProdDesc("");
    setProdCategory("");
    setProdUom("EA");
    setProdCost("0");
    setProdPrice("0");
    setProdReorder("10");
    setProdActive(true);
    setProductModalOpen(true);
  };

  const openEditProduct = (p: ProductDto) => {
    setEditingProduct(p);
    setProdSku(p.sku);
    setProdName(p.name);
    setProdDesc(p.description ?? "");
    setProdCategory(p.category);
    setProdUom(p.unitOfMeasure);
    setProdCost(String(p.unitCost));
    setProdPrice(String(p.unitPrice));
    setProdReorder(String(p.reorderLevel));
    setProdActive(p.isActive);
    setProductModalOpen(true);
  };

  const handleSaveWarehouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWh(true);
    try {
      await inventoryApi.createWarehouse({
        code: whCode,
        name: whName,
        location: whLocation || undefined,
      });
      toast.success("Warehouse created", `${whCode.toUpperCase()} — ${whName}`);
      setWarehouseModalOpen(false);
      setWhCode("");
      setWhName("");
      setWhLocation("");
      await Promise.all([loadWarehouses(), loadLookups()]);
    } catch (err) {
      toast.error("Failed to create warehouse", extractErrorMessage(err));
    } finally {
      setSavingWh(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProd(true);
    try {
      if (editingProduct) {
        await inventoryApi.updateProduct(editingProduct.id, {
          name: prodName,
          description: prodDesc || undefined,
          category: prodCategory,
          unitOfMeasure: prodUom,
          unitCost: Number(prodCost),
          unitPrice: Number(prodPrice),
          reorderLevel: Number(prodReorder),
          isActive: prodActive,
        });
        toast.success("Product updated", `${editingProduct.sku} saved.`);
      } else {
        await inventoryApi.createProduct({
          sku: prodSku,
          name: prodName,
          description: prodDesc || undefined,
          category: prodCategory,
          unitOfMeasure: prodUom,
          unitCost: Number(prodCost),
          unitPrice: Number(prodPrice),
          reorderLevel: Number(prodReorder),
        });
        toast.success("Product created", `${prodSku.toUpperCase()} added to catalog.`);
      }
      setProductModalOpen(false);
      await Promise.all([loadProducts(), loadLookups()]);
    } catch (err) {
      toast.error("Failed to save product", extractErrorMessage(err));
    } finally {
      setSavingProd(false);
    }
  };

  const handleAdjustStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdj(true);
    try {
      await inventoryApi.adjustStock({
        productId: adjProductId,
        warehouseId: adjWarehouseId,
        deltaQuantity: Number(adjDelta),
        notes: adjNotes || undefined,
      });
      toast.success("Stock adjusted", "Quantity on hand updated and logged.");
      setAdjustOpen(false);
      setAdjDelta("");
      setAdjNotes("");
      await loadStock();
      if (tab === "movements") await loadMovements();
    } catch (err) {
      toast.error("Stock adjustment failed", extractErrorMessage(err));
    } finally {
      setSavingAdj(false);
    }
  };

  const handleTransferStock = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTr(true);
    try {
      await inventoryApi.transferStock({
        productId: trProductId,
        fromWarehouseId: trFromId,
        toWarehouseId: trToId,
        quantity: Number(trQty),
        notes: trNotes || undefined,
      });
      toast.success("Transfer completed", "Stock moved atomically between warehouses.");
      setTransferOpen(false);
      setTrQty("");
      setTrNotes("");
      await loadStock();
      if (tab === "movements") await loadMovements();
    } catch (err) {
      toast.error("Stock transfer failed", extractErrorMessage(err));
    } finally {
      setSavingTr(false);
    }
  };

  const stockColumns: DataColumn<StockLevelDto>[] = [
    {
      key: "product",
      header: "Product",
      render: (s) => (
        <div>
          <span className="font-mono text-xs font-semibold text-accent-text">
            {s.productSku}
          </span>
          <p className="text-sm font-medium text-text-primary">{s.productName}</p>
        </div>
      ),
    },
    {
      key: "warehouse",
      header: "Warehouse",
      render: (s) => (
        <div>
          <span className="font-mono text-xs font-semibold text-text-primary">
            {s.warehouseCode}
          </span>
          <p className="text-xs text-text-muted">{s.warehouseName}</p>
        </div>
      ),
    },
    {
      key: "onHand",
      header: "On Hand",
      align: "right",
      render: (s) => (
        <span className="font-mono tabular-nums">{formatNumber(s.quantityOnHand)}</span>
      ),
    },
    {
      key: "reserved",
      header: "Reserved",
      align: "right",
      render: (s) => (
        <span className="font-mono tabular-nums text-text-secondary">
          {formatNumber(s.quantityReserved)}
        </span>
      ),
    },
    {
      key: "available",
      header: "Available",
      align: "right",
      render: (s) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatNumber(s.availableQuantity)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Health",
      render: (s) => (
        <Badge tone={s.isLowStock ? "amber" : "emerald"} dot>
          {s.isLowStock ? `Low (≤ ${formatNumber(s.reorderLevel)})` : "Healthy"}
        </Badge>
      ),
    },
  ];

  const productColumns: DataColumn<ProductDto>[] = [
    {
      key: "sku",
      header: "SKU & Name",
      render: (p) => (
        <div>
          <span className="font-mono text-xs font-semibold text-accent-text">{p.sku}</span>
          <p className="font-medium text-text-primary">{p.name}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (p) => <Badge tone="neutral">{p.category}</Badge>,
    },
    {
      key: "uom",
      header: "UoM",
      render: (p) => <span className="font-mono text-xs">{p.unitOfMeasure}</span>,
    },
    {
      key: "cost",
      header: "Unit Cost",
      align: "right",
      render: (p) => (
        <span className="font-mono tabular-nums">{formatCurrency(p.unitCost)}</span>
      ),
    },
    {
      key: "price",
      header: "Unit Price",
      align: "right",
      render: (p) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(p.unitPrice)}
        </span>
      ),
    },
    {
      key: "reorder",
      header: "Reorder At",
      align: "right",
      render: (p) => (
        <span className="font-mono tabular-nums">{formatNumber(p.reorderLevel)}</span>
      ),
    },
    {
      key: "active",
      header: "Status",
      render: (p) => (
        <Badge tone={p.isActive ? "emerald" : "neutral"} dot>
          {p.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
    ...(canManage
      ? [
          {
            key: "actions",
            header: "Actions",
            align: "right" as const,
            render: (p: ProductDto) => (
              <Button
                size="xs"
                variant="outline"
                leftIcon={<Edit3 className="h-3 w-3" />}
                onClick={() => openEditProduct(p)}
              >
                Edit
              </Button>
            ),
          },
        ]
      : []),
  ];

  const warehouseColumns: DataColumn<WarehouseDto>[] = [
    {
      key: "code",
      header: "Code",
      render: (w) => (
        <span className="font-mono text-xs font-semibold text-accent-text">{w.code}</span>
      ),
    },
    {
      key: "name",
      header: "Warehouse Name",
      render: (w) => <span className="font-medium text-text-primary">{w.name}</span>,
    },
    {
      key: "location",
      header: "Location",
      render: (w) => (
        <span className="text-xs text-text-secondary">{w.location || "—"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (w) => (
        <Badge tone={w.isActive ? "emerald" : "neutral"} dot>
          {w.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
    },
  ];

  const movementColumns: DataColumn<StockMovementDto>[] = [
    {
      key: "occurred",
      header: "Timestamp",
      render: (m) => (
        <span className="font-mono text-xs text-text-secondary whitespace-nowrap">
          {formatDateTime(m.occurredAtUtc)}
        </span>
      ),
    },
    {
      key: "type",
      header: "Movement",
      render: (m) => <StatusBadge status={m.movementType} />,
    },
    {
      key: "product",
      header: "Product",
      render: (m) => (
        <span className="font-mono text-xs font-semibold text-text-primary">
          {m.productSku}
        </span>
      ),
    },
    {
      key: "warehouse",
      header: "Warehouse",
      render: (m) => (
        <span className="font-mono text-xs text-text-secondary">{m.warehouseCode}</span>
      ),
    },
    {
      key: "quantity",
      header: "Quantity",
      align: "right",
      render: (m) => (
        <span
          className={
            m.quantity >= 0
              ? "font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums"
              : "font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums"
          }
        >
          {m.quantity > 0 ? `+${formatNumber(m.quantity)}` : formatNumber(m.quantity)}
        </span>
      ),
    },
    {
      key: "reference",
      header: "Reference / Notes",
      render: (m) => (
        <div>
          <span className="text-xs font-medium text-text-primary">
            {m.referenceType || "—"}
          </span>
          {m.notes && <p className="text-xs text-text-muted truncate max-w-xs">{m.notes}</p>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Supply Chain & WMS"
        title="Inventory & Warehouses"
        description="Monitor stock availability, adjust inventory counts, execute inter-warehouse transfers, and manage your SKU catalog."
        actions={
          canManage && (
            <>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                onClick={() => {
                  setAdjProductId(allProducts[0]?.id ?? "");
                  setAdjWarehouseId(allWarehouses[0]?.id ?? "");
                  setAdjustOpen(true);
                }}
              >
                Adjust Stock
              </Button>
              <Button
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeftRight className="h-3.5 w-3.5" />}
                onClick={() => {
                  setTrProductId(allProducts[0]?.id ?? "");
                  setTrFromId(allWarehouses[0]?.id ?? "");
                  setTrToId(allWarehouses[1]?.id ?? "");
                  setTransferOpen(true);
                }}
              >
                Transfer Stock
              </Button>
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={
                  tab === "warehouses"
                    ? () => setWarehouseModalOpen(true)
                    : openCreateProduct
                }
              >
                {tab === "warehouses" ? "New Warehouse" : "New Product"}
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
            id: "stock",
            label: "Stock Levels",
            count: stockTotal || undefined,
            icon: <Boxes className="h-4 w-4" />,
          },
          {
            id: "products",
            label: "Products",
            count: productsTotal || allProducts.length || undefined,
            icon: <Package className="h-4 w-4" />,
          },
          {
            id: "warehouses",
            label: "Warehouses",
            count: whTotal || allWarehouses.length || undefined,
            icon: <Warehouse className="h-4 w-4" />,
          },
          {
            id: "movements",
            label: "Movement Ledger",
            icon: <History className="h-4 w-4" />,
          },
        ]}
      />

      {tab === "stock" && (
        <DataTable
          columns={stockColumns}
          data={stock}
          getRowKey={(s) => s.id}
          loading={stockLoading}
          error={stockError}
          search={stockSearch}
          onSearchChange={(v) => {
            setStockSearch(v);
            setStockPage(1);
          }}
          searchPlaceholder="Search SKU, product, or warehouse..."
          toolbarExtra={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={stockWarehouseId}
                onChange={(e) => {
                  setStockWarehouseId(e.target.value);
                  setStockPage(1);
                }}
                className="h-8.5 w-48 text-xs"
              >
                <option value="">All Warehouses</option>
                {allWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </Select>
              <label className="inline-flex items-center gap-2 rounded-lg border border-border-strong bg-surface px-3 h-8.5 text-xs font-medium text-text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => {
                    setLowStockOnly(e.target.checked);
                    setStockPage(1);
                  }}
                  className="accent-indigo-600"
                />
                Low Stock Only
              </label>
            </div>
          }
          onRefresh={() => void loadStock()}
          page={stockPage}
          totalPages={stockTotalPages}
          totalCount={stockTotal}
          pageSize={15}
          onPageChange={setStockPage}
        />
      )}

      {tab === "products" && (
        <DataTable
          columns={productColumns}
          data={products}
          getRowKey={(p) => p.id}
          loading={productsLoading}
          error={productsError}
          search={productsSearch}
          onSearchChange={(v) => {
            setProductsSearch(v);
            setProductsPage(1);
          }}
          searchPlaceholder="Search SKU or product name..."
          toolbarExtra={
            <Input
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setProductsPage(1);
              }}
              placeholder="Filter category..."
              className="h-8.5 w-44 text-xs"
            />
          }
          onRefresh={() => void loadProducts()}
          page={productsPage}
          totalPages={productsTotalPages}
          totalCount={productsTotal}
          pageSize={15}
          onPageChange={setProductsPage}
        />
      )}

      {tab === "warehouses" && (
        <DataTable
          columns={warehouseColumns}
          data={warehouses}
          getRowKey={(w) => w.id}
          loading={whLoading}
          error={whError}
          search={whSearch}
          onSearchChange={(v) => {
            setWhSearch(v);
            setWhPage(1);
          }}
          searchPlaceholder="Search warehouse code or name..."
          toolbarExtra={
            canManage && (
              <Button
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setWarehouseModalOpen(true)}
              >
                Add Warehouse
              </Button>
            )
          }
          onRefresh={() => void loadWarehouses()}
          page={whPage}
          totalPages={whTotalPages}
          totalCount={whTotal}
          pageSize={15}
          onPageChange={setWhPage}
        />
      )}

      {tab === "movements" && (
        <DataTable
          columns={movementColumns}
          data={movements}
          getRowKey={(m) => m.id}
          loading={movLoading}
          error={movError}
          toolbarExtra={
            <Select
              value={movProductId}
              onChange={(e) => {
                setMovProductId(e.target.value);
                setMovPage(1);
              }}
              className="h-8.5 w-64 text-xs"
            >
              <option value="">All Products</option>
              {allProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name}
                </option>
              ))}
            </Select>
          }
          onRefresh={() => void loadMovements()}
          page={movPage}
          totalPages={movTotalPages}
          totalCount={movTotal}
          pageSize={20}
          onPageChange={setMovPage}
        />
      )}

      {/* Create Warehouse Modal */}
      <Modal
        open={warehouseModalOpen}
        onClose={() => setWarehouseModalOpen(false)}
        title="Create Warehouse"
        description="Register a new physical or virtual storage facility."
        footer={
          <>
            <Button variant="outline" onClick={() => setWarehouseModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="warehouse-form" loading={savingWh}>
              Create Warehouse
            </Button>
          </>
        }
      >
        <form id="warehouse-form" onSubmit={handleSaveWarehouse} className="space-y-4">
          <FormField label="Warehouse Code" required hint="Uppercased automatically (max 30 chars)">
            <Input
              required
              maxLength={30}
              value={whCode}
              onChange={(e) => setWhCode(e.target.value)}
              placeholder="WH-NYC-01"
            />
          </FormField>
          <FormField label="Warehouse Name" required>
            <Input
              required
              maxLength={150}
              value={whName}
              onChange={(e) => setWhName(e.target.value)}
              placeholder="New York Distribution Hub"
            />
          </FormField>
          <FormField label="Location / Address">
            <Input
              value={whLocation}
              onChange={(e) => setWhLocation(e.target.value)}
              placeholder="Newark, NJ"
            />
          </FormField>
        </form>
      </Modal>

      {/* Create / Edit Product Modal */}
      <Modal
        open={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? `Edit Product — ${editingProduct.sku}` : "Create Product"}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setProductModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="product-form" loading={savingProd}>
              {editingProduct ? "Save Changes" : "Create Product"}
            </Button>
          </>
        }
      >
        <form id="product-form" onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="SKU" required>
              <Input
                required
                disabled={Boolean(editingProduct)}
                maxLength={50}
                value={prodSku}
                onChange={(e) => setProdSku(e.target.value)}
                placeholder="SKU-1001"
              />
            </FormField>
            <FormField label="Product Name" required>
              <Input
                required
                maxLength={200}
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Enterprise Workstation Pro"
              />
            </FormField>
            <FormField label="Category" required>
              <Input
                required
                maxLength={100}
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                placeholder="Hardware"
              />
            </FormField>
            <FormField label="Unit of Measure" required>
              <Input
                required
                maxLength={20}
                value={prodUom}
                onChange={(e) => setProdUom(e.target.value)}
                placeholder="EA / BOX / KG"
              />
            </FormField>
            <FormField label="Unit Cost" required>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={prodCost}
                onChange={(e) => setProdCost(e.target.value)}
              />
            </FormField>
            <FormField label="Unit Selling Price" required>
              <Input
                type="number"
                step="0.01"
                min="0"
                required
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
              />
            </FormField>
            <FormField label="Reorder Level" required>
              <Input
                type="number"
                step="1"
                min="0"
                required
                value={prodReorder}
                onChange={(e) => setProdReorder(e.target.value)}
              />
            </FormField>
            {editingProduct && (
              <FormField label="Availability">
                <label className="inline-flex h-9 items-center gap-2 text-sm text-text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodActive}
                    onChange={(e) => setProdActive(e.target.checked)}
                    className="h-4 w-4 accent-indigo-600"
                  />
                  Product is Active
                </label>
              </FormField>
            )}
          </div>
          <FormField label="Description">
            <Textarea
              value={prodDesc}
              onChange={(e) => setProdDesc(e.target.value)}
              placeholder="Optional technical specifications..."
            />
          </FormField>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        title="Manual Stock Adjustment"
        description="Increase (+) or decrease (-) on-hand quantity with audit movement tracking."
        footer={
          <>
            <Button variant="outline" onClick={() => setAdjustOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="adjust-form" loading={savingAdj}>
              Apply Adjustment
            </Button>
          </>
        }
      >
        <form id="adjust-form" onSubmit={handleAdjustStock} className="space-y-4">
          <FormField label="Product" required>
            <Select
              required
              value={adjProductId}
              onChange={(e) => setAdjProductId(e.target.value)}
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
          <FormField label="Warehouse" required>
            <Select
              required
              value={adjWarehouseId}
              onChange={(e) => setAdjWarehouseId(e.target.value)}
            >
              <option value="">Select warehouse...</option>
              {allWarehouses
                .filter((w) => w.isActive)
                .map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
            </Select>
          </FormField>
          <FormField label="Delta Quantity" hint="Positive adds stock, negative deducts (cannot be 0)" required>
            <Input
              type="number"
              step="0.01"
              required
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              placeholder="e.g. 25 or -5"
            />
          </FormField>
          <FormField label="Reason / Notes">
            <Input
              value={adjNotes}
              onChange={(e) => setAdjNotes(e.target.value)}
              placeholder="Cycle count reconciliation"
            />
          </FormField>
        </form>
      </Modal>

      {/* Transfer Stock Modal */}
      <Modal
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Inter-Warehouse Stock Transfer"
        description="Atomically move available stock from one warehouse to another."
        footer={
          <>
            <Button variant="outline" onClick={() => setTransferOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="transfer-form" loading={savingTr}>
              Execute Transfer
            </Button>
          </>
        }
      >
        <form id="transfer-form" onSubmit={handleTransferStock} className="space-y-4">
          <FormField label="Product" required>
            <Select
              required
              value={trProductId}
              onChange={(e) => setTrProductId(e.target.value)}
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Source Warehouse" required>
              <Select
                required
                value={trFromId}
                onChange={(e) => setTrFromId(e.target.value)}
              >
                <option value="">From...</option>
                {allWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Destination Warehouse" required>
              <Select
                required
                value={trToId}
                onChange={(e) => setTrToId(e.target.value)}
              >
                <option value="">To...</option>
                {allWarehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.code} — {w.name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <FormField label="Quantity to Transfer" required>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              required
              value={trQty}
              onChange={(e) => setTrQty(e.target.value)}
              placeholder="10"
            />
          </FormField>
          <FormField label="Transfer Notes">
            <Input
              value={trNotes}
              onChange={(e) => setTrNotes(e.target.value)}
              placeholder="Rebalancing regional stock"
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
