import { apiRequest, buildQueryString } from "@/lib/api/client";
import type {
  AuditLogDto,
  AuthResponse,
  LoginRequest,
  PagedQuery,
  PagedResult,
  RefreshTokenRequest,
  RegisterUserRequest,
  UpdateUserRolesRequest,
  UserDto,
} from "@/lib/types/erp";

export const authApi = {
  login: (request: LoginRequest) =>
    apiRequest<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: request,
      skipAuth: true,
    }),

  refresh: (request: RefreshTokenRequest) =>
    apiRequest<AuthResponse>("/api/v1/auth/refresh", {
      method: "POST",
      body: request,
      skipAuth: true,
    }),

  me: () => apiRequest<UserDto>("/api/v1/auth/me"),

  listUsers: (query: PagedQuery) =>
    apiRequest<PagedResult<UserDto>>(
      `/api/v1/auth/users${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
      })}`
    ),

  registerUser: (request: RegisterUserRequest) =>
    apiRequest<UserDto>("/api/v1/auth/users", {
      method: "POST",
      body: request,
    }),

  updateUserRoles: (userId: string, request: UpdateUserRolesRequest) =>
    apiRequest<UserDto>(`/api/v1/auth/users/${userId}/roles`, {
      method: "PUT",
      body: request,
    }),

  listAuditLogs: (query: PagedQuery & { entityName?: string }) =>
    apiRequest<PagedResult<AuditLogDto>>(
      `/api/v1/auth/audit-logs${buildQueryString({
        page: query.page,
        pageSize: query.pageSize,
        search: query.search,
        entityName: query.entityName,
      })}`
    ),

  checkHealth: () =>
    apiRequest<{ status: string; totalDurationMs: number }>("/health/ready", {
      skipAuth: true,
    }),
};

