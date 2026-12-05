import { apiRequest, buildQueryString } from "@/lib/api/client";
import type {
  CreatePurchaseOrderRequest,
  CreateSupplierRequest,
  PagedQuery,
  PagedResult,
  PurchaseOrderDto,
  PurchaseOrderStatus,
  ReceivePurchaseOrderRequest,
  SupplierDto,
} from "@/lib/types/erp";

export const procurementApi = {
  listSuppliers: (query: PagedQuery) =>
    apiRequest<PagedResult<SupplierDto>>(
      `/api/v1/procurement/suppliers${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
      })}`
    ),

  createSupplier: (request: CreateSupplierRequest) =>
    apiRequest<SupplierDto>("/api/v1/procurement/suppliers", {
      method: "POST",
      body: request,
    }),

  listPurchaseOrders: (query: PagedQuery & { status?: PurchaseOrderStatus }) =>
    apiRequest<PagedResult<PurchaseOrderDto>>(
      `/api/v1/procurement/purchase-orders${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        status: query.status,
      })}`
    ),

  getPurchaseOrder: (id: string) =>
    apiRequest<PurchaseOrderDto>(`/api/v1/procurement/purchase-orders/${id}`),

  createPurchaseOrder: (request: CreatePurchaseOrderRequest) =>
    apiRequest<PurchaseOrderDto>("/api/v1/procurement/purchase-orders", {
      method: "POST",
      body: request,
    }),

  approvePurchaseOrder: (id: string) =>
    apiRequest<PurchaseOrderDto>(`/api/v1/procurement/purchase-orders/${id}/approve`, {
      method: "POST",
    }),

  receivePurchaseOrder: (id: string, request: ReceivePurchaseOrderRequest) =>
    apiRequest<PurchaseOrderDto>(`/api/v1/procurement/purchase-orders/${id}/receive`, {
      method: "POST",
      body: request,
    }),

  cancelPurchaseOrder: (id: string) =>
    apiRequest<PurchaseOrderDto>(`/api/v1/procurement/purchase-orders/${id}/cancel`, {
      method: "POST",
    }),
};

