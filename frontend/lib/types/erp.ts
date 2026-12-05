export const ERP_ROLES = [
  "Admin",
  "FinanceManager",
  "InventoryManager",
  "SalesManager",
  "ProcurementManager",
  "HrManager",
  "Employee",
] as const;

export type ErpRole = (typeof ERP_ROLES)[number];

export interface PagedQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  traceId?: string;
  errors?: Record<string, string[]>;
}

// ---------------- Identity & Auth ----------------
export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  roles: ErpRole[];
  createdAtUtc: string;
}

export interface AuthResponse {
  accessToken: string;
  expiresAtUtc: string;
  refreshToken: string;
  user: UserDto;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  email: string;
  refreshToken: string;
}

export interface RegisterUserRequest {
  email: string;
  fullName: string;
  password: string;
  roles: ErpRole[];
}

export interface UpdateUserRolesRequest {
  roles: ErpRole[];
  isActive: boolean;
}

export interface AuditLogDto {
  id: string;
  userId?: string | null;
  userEmail?: string | null;
  action: string;
  entityName: string;
  entityId: string;
  changesJson?: string | null;
  timestampUtc: string;
}

// ---------------- Enums ----------------
export type StockMovementType =
  | "Inbound"
  | "Outbound"
  | "Adjustment"
  | "TransferIn"
  | "TransferOut";

export type PurchaseOrderStatus =
  | "Draft"
  | "Approved"
  | "PartiallyReceived"
  | "Received"
  | "Cancelled";

export type SalesOrderStatus = "Draft" | "Confirmed" | "Fulfilled" | "Cancelled";

export type InvoiceStatus = "Issued" | "PartiallyPaid" | "Paid" | "Overdue" | "Void";

export type PaymentMethod = "BankTransfer" | "Card" | "Cash";

export type AccountType = "Asset" | "Liability" | "Equity" | "Revenue" | "Expense";

export type JournalEntryStatus = "Draft" | "Posted" | "Reversed";

export type EmployeeStatus = "Active" | "OnLeave" | "Terminated";

export type LeaveType = "Annual" | "Sick" | "Unpaid";

export type LeaveStatus = "Pending" | "Approved" | "Rejected";

export type PayrollStatus = "Draft" | "Processed";

// ---------------- Inventory ----------------
export interface WarehouseDto {
  id: string;
  code: string;
  name: string;
  location?: string | null;
  isActive: boolean;
}

export interface CreateWarehouseRequest {
  code: string;
  name: string;
  location?: string;
}

export interface ProductDto {
  id: string;
  sku: string;
  name: string;
  description?: string | null;
  category: string;
  unitOfMeasure: string;
  unitCost: number;
  unitPrice: number;
  reorderLevel: number;
  isActive: boolean;
}

export interface CreateProductRequest {
  sku: string;
  name: string;
  description?: string;
  category: string;
  unitOfMeasure: string;
  unitCost: number;
  unitPrice: number;
  reorderLevel: number;
}

export interface UpdateProductRequest {
  name: string;
  description?: string;
  category: string;
  unitOfMeasure: string;
  unitCost: number;
  unitPrice: number;
  reorderLevel: number;
  isActive: boolean;
}

export interface StockLevelDto {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  quantityOnHand: number;
  quantityReserved: number;
  availableQuantity: number;
  reorderLevel: number;
  isLowStock: boolean;
}

export interface AdjustStockRequest {
  productId: string;
  warehouseId: string;
  deltaQuantity: number;
  notes?: string;
}

export interface TransferStockRequest {
  productId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  notes?: string;
}

export interface StockMovementDto {
  id: string;
  productId: string;
  productSku: string;
  warehouseId: string;
  warehouseCode: string;
  movementType: StockMovementType;
  quantity: number;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
  occurredAtUtc: string;
}

// ---------------- Procurement ----------------
export interface SupplierDto {
  id: string;
  code: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  paymentTermsDays: number;
  isActive: boolean;
}

export interface CreateSupplierRequest {
  code: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  paymentTermsDays: number;
}

export interface PurchaseOrderLineRequest {
  productId: string;
  quantityOrdered: number;
  unitCost: number;
}

export interface CreatePurchaseOrderRequest {
  supplierId: string;
  warehouseId: string;
  expectedDateUtc?: string | null;
  notes?: string;
  lines: PurchaseOrderLineRequest[];
}

export interface ReceiveLineRequest {
  purchaseOrderLineId: string;
  quantityReceived: number;
}

export interface ReceivePurchaseOrderRequest {
  lines: ReceiveLineRequest[];
  notes?: string;
}

export interface PurchaseOrderLineDto {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
  lineTotal: number;
}

export interface PurchaseOrderDto {
  id: string;
  orderNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseCode: string;
  status: PurchaseOrderStatus;
  orderDateUtc: string;
  expectedDateUtc?: string | null;
  totalAmount: number;
  notes?: string | null;
  lines: PurchaseOrderLineDto[];
}

// ---------------- Sales ----------------
export interface CustomerDto {
  id: string;
  code: string;
  name: string;
  email: string;
  phone?: string | null;
  billingAddress?: string | null;
  creditLimit: number;
  isActive: boolean;
}

export interface CreateCustomerRequest {
  code: string;
  name: string;
  email: string;
  phone?: string;
  billingAddress?: string;
  creditLimit: number;
}

export interface SalesOrderLineRequest {
  productId: string;
  quantity: number;
  unitPriceOverride?: number | null;
}

export interface CreateSalesOrderRequest {
  customerId: string;
  warehouseId: string;
  notes?: string;
  lines: SalesOrderLineRequest[];
}

export interface FulfillSalesOrderRequest {
  taxRatePercent: number;
  paymentDueDays: number;
}

export interface RecordPaymentRequest {
  amount: number;
  method: PaymentMethod;
  reference?: string;
}

export interface SalesOrderLineDto {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SalesOrderDto {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  warehouseId: string;
  warehouseCode: string;
  status: SalesOrderStatus;
  orderDateUtc: string;
  totalAmount: number;
  notes?: string | null;
  invoiceId?: string | null;
  lines: SalesOrderLineDto[];
}

export interface PaymentDto {
  id: string;
  amount: number;
  paymentDateUtc: string;
  method: PaymentMethod;
  reference?: string | null;
}

export interface InvoiceDto {
  id: string;
  invoiceNumber: string;
  salesOrderId: string;
  salesOrderNumber: string;
  customerId: string;
  customerName: string;
  status: InvoiceStatus;
  issueDateUtc: string;
  dueDateUtc: string;
  subTotal: number;
  taxAmount: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  payments: PaymentDto[];
}

// ---------------- Accounting ----------------
export interface AccountDto {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  description?: string | null;
  isActive: boolean;
  isSystemAccount: boolean;
}

export interface CreateAccountRequest {
  code: string;
  name: string;
  type: AccountType;
  description?: string;
}

export interface JournalLineRequest {
  accountId: string;
  debit: number;
  credit: number;
  description?: string;
}

export interface CreateJournalEntryRequest {
  entryDateUtc: string;
  description: string;
  reference?: string;
  lines: JournalLineRequest[];
  postImmediately: boolean;
}

export interface JournalLineDto {
  id: string;
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number;
  credit: number;
  description?: string | null;
}

export interface JournalEntryDto {
  id: string;
  entryNumber: string;
  entryDateUtc: string;
  description: string;
  reference?: string | null;
  status: JournalEntryStatus;
  totalDebit: number;
  totalCredit: number;
  lines: JournalLineDto[];
}

export interface TrialBalanceRowDto {
  accountId: string;
  accountCode: string;
  accountName: string;
  type: AccountType;
  totalDebit: number;
  totalCredit: number;
  netBalance: number;
}

export interface TrialBalanceDto {
  asOfUtc: string;
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  rows: TrialBalanceRowDto[];
}

export interface FinancialSummaryDto {
  totalAssets: number;
  totalLiabilities: number;
  totalEquity: number;
  totalRevenue: number;
  totalExpenses: number;
  netIncome: number;
}

// ---------------- HR & Payroll ----------------
export interface DepartmentDto {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  employeeCount: number;
}

export interface CreateDepartmentRequest {
  code: string;
  name: string;
  description?: string;
}

export interface EmployeeDto {
  id: string;
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string | null;
  departmentId: string;
  departmentName: string;
  jobTitle: string;
  hireDate: string;
  baseSalary: number;
  status: EmployeeStatus;
}

export interface CreateEmployeeRequest {
  employeeNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  departmentId: string;
  jobTitle: string;
  hireDate: string;
  baseSalary: number;
  userId?: string | null;
}

export interface LeaveRequestDto {
  id: string;
  employeeId: string;
  employeeName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason?: string | null;
  status: LeaveStatus;
  reviewedBy?: string | null;
  reviewedAtUtc?: string | null;
}

export interface CreateLeaveRequest {
  employeeId: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason?: string;
}

export interface RunPayrollRequest {
  periodYear: number;
  periodMonth: number;
  defaultTaxDeductionPercent: number;
}

export interface PayslipDto {
  id: string;
  employeeId: string;
  employeeNumber: string;
  employeeName: string;
  baseSalary: number;
  bonus: number;
  deductions: number;
  netPay: number;
}

export interface PayrollRunDto {
  id: string;
  periodYear: number;
  periodMonth: number;
  status: PayrollStatus;
  processedAtUtc?: string | null;
  totalGross: number;
  totalDeductions: number;
  totalNet: number;
  payslips: PayslipDto[];
}

