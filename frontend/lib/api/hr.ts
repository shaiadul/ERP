import { apiRequest, buildQueryString } from "@/lib/api/client";
import type {
  CreateDepartmentRequest,
  CreateEmployeeRequest,
  CreateLeaveRequest,
  DepartmentDto,
  EmployeeDto,
  LeaveRequestDto,
  LeaveStatus,
  PagedQuery,
  PagedResult,
  PayrollRunDto,
  RunPayrollRequest,
} from "@/lib/types/erp";

export const hrApi = {
  listDepartments: (query: PagedQuery) =>
    apiRequest<PagedResult<DepartmentDto>>(
      `/api/v1/hr/departments${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
      })}`
    ),

  createDepartment: (request: CreateDepartmentRequest) =>
    apiRequest<DepartmentDto>("/api/v1/hr/departments", {
      method: "POST",
      body: request,
    }),

  listEmployees: (query: PagedQuery & { departmentId?: string }) =>
    apiRequest<PagedResult<EmployeeDto>>(
      `/api/v1/hr/employees${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        departmentId: query.departmentId,
      })}`
    ),

  createEmployee: (request: CreateEmployeeRequest) =>
    apiRequest<EmployeeDto>("/api/v1/hr/employees", {
      method: "POST",
      body: request,
    }),

  listLeaveRequests: (query: PagedQuery & { status?: LeaveStatus }) =>
    apiRequest<PagedResult<LeaveRequestDto>>(
      `/api/v1/hr/leave-requests${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        status: query.status,
      })}`
    ),

  submitLeaveRequest: (request: CreateLeaveRequest) =>
    apiRequest<LeaveRequestDto>("/api/v1/hr/leave-requests", {
      method: "POST",
      body: request,
    }),

  approveLeaveRequest: (id: string) =>
    apiRequest<LeaveRequestDto>(`/api/v1/hr/leave-requests/${id}/approve`, {
      method: "POST",
    }),

  rejectLeaveRequest: (id: string) =>
    apiRequest<LeaveRequestDto>(`/api/v1/hr/leave-requests/${id}/reject`, {
      method: "POST",
    }),

  listPayrollRuns: (query: PagedQuery) =>
    apiRequest<PagedResult<PayrollRunDto>>(
      `/api/v1/hr/payroll-runs${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
      })}`
    ),

  processPayroll: (request: RunPayrollRequest) =>
    apiRequest<PayrollRunDto>("/api/v1/hr/payroll-runs", {
      method: "POST",
      body: request,
    }),
};

