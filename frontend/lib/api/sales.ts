import { apiRequest, buildQueryString } from "@/lib/api/client";
import type {
  CreateCustomerRequest,
  CreateSalesOrderRequest,
  CustomerDto,
  FulfillSalesOrderRequest,
  InvoiceDto,
  InvoiceStatus,
  PagedQuery,
  PagedResult,
  RecordPaymentRequest,
  SalesOrderDto,
  SalesOrderStatus,
} from "@/lib/types/erp";

export const salesApi = {
  listCustomers: (query: PagedQuery) =>
    apiRequest<PagedResult<CustomerDto>>(
      `/api/v1/sales/customers${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
      })}`
    ),

  createCustomer: (request: CreateCustomerRequest) =>
    apiRequest<CustomerDto>("/api/v1/sales/customers", {
      method: "POST",
      body: request,
    }),

  listSalesOrders: (query: PagedQuery & { status?: SalesOrderStatus }) =>
    apiRequest<PagedResult<SalesOrderDto>>(
      `/api/v1/sales/orders${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        status: query.status,
      })}`
    ),

  getSalesOrder: (id: string) => apiRequest<SalesOrderDto>(`/api/v1/sales/orders/${id}`),

  createSalesOrder: (request: CreateSalesOrderRequest) =>
    apiRequest<SalesOrderDto>("/api/v1/sales/orders", {
      method: "POST",
      body: request,
    }),

  confirmSalesOrder: (id: string) =>
    apiRequest<SalesOrderDto>(`/api/v1/sales/orders/${id}/confirm`, {
      method: "POST",
    }),

  fulfillSalesOrder: (id: string, request: FulfillSalesOrderRequest) =>
    apiRequest<InvoiceDto>(`/api/v1/sales/orders/${id}/fulfill`, {
      method: "POST",
      body: request,
    }),

  cancelSalesOrder: (id: string) =>
    apiRequest<SalesOrderDto>(`/api/v1/sales/orders/${id}/cancel`, {
      method: "POST",
    }),

  listInvoices: (query: PagedQuery & { status?: InvoiceStatus }) =>
    apiRequest<PagedResult<InvoiceDto>>(
      `/api/v1/sales/invoices${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        status: query.status,
      })}`
    ),

  getInvoice: (id: string) => apiRequest<InvoiceDto>(`/api/v1/sales/invoices/${id}`),

  recordPayment: (invoiceId: string, request: RecordPaymentRequest) =>
    apiRequest<InvoiceDto>(`/api/v1/sales/invoices/${invoiceId}/payments`, {
      method: "POST",
      body: request,
    }),
};

