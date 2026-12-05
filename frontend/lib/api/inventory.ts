import { apiRequest, buildQueryString } from "@/lib/api/client";
import type {
  AdjustStockRequest,
  CreateProductRequest,
  CreateWarehouseRequest,
  PagedQuery,
  PagedResult,
  ProductDto,
  StockLevelDto,
  StockMovementDto,
  TransferStockRequest,
  UpdateProductRequest,
  WarehouseDto,
} from "@/lib/types/erp";

export const inventoryApi = {
  listWarehouses: (query: PagedQuery) =>
    apiRequest<PagedResult<WarehouseDto>>(
      `/api/v1/inventory/warehouses${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
      })}`
    ),

  createWarehouse: (request: CreateWarehouseRequest) =>
    apiRequest<WarehouseDto>("/api/v1/inventory/warehouses", {
      method: "POST",
      body: request,
    }),

  listProducts: (query: PagedQuery & { category?: string }) =>
    apiRequest<PagedResult<ProductDto>>(
      `/api/v1/inventory/products${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        category: query.category,
      })}`
    ),

  createProduct: (request: CreateProductRequest) =>
    apiRequest<ProductDto>("/api/v1/inventory/products", {
      method: "POST",
      body: request,
    }),

  updateProduct: (productId: string, request: UpdateProductRequest) =>
    apiRequest<ProductDto>(`/api/v1/inventory/products/${productId}`, {
      method: "PUT",
      body: request,
    }),

  listStockLevels: (query: PagedQuery & { warehouseId?: string; lowStockOnly?: boolean }) =>
    apiRequest<PagedResult<StockLevelDto>>(
      `/api/v1/inventory/stock${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        warehouseId: query.warehouseId,
        lowStockOnly: query.lowStockOnly ? true : undefined,
      })}`
    ),

  adjustStock: (request: AdjustStockRequest) =>
    apiRequest<StockLevelDto>("/api/v1/inventory/stock/adjust", {
      method: "POST",
      body: request,
    }),

  transferStock: (request: TransferStockRequest) =>
    apiRequest<void>("/api/v1/inventory/stock/transfer", {
      method: "POST",
      body: request,
    }),

  listMovements: (query: PagedQuery & { productId?: string }) =>
    apiRequest<PagedResult<StockMovementDto>>(
      `/api/v1/inventory/movements${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        productId: query.productId,
      })}`
    ),
};

