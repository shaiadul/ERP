# Enterprise ERP Web API (.NET 10)

A production-ready, Clean Architecture Enterprise Resource Planning (ERP) backend built with **.NET 10**, **ASP.NET Core**, **Entity Framework Core**, and **PostgreSQL**.

## Architecture
- `Erp.Domain`: Core entities, value invariants, role definitions, enums, and domain exceptions.
- `Erp.Application`: Business services, DTOs, FluentValidation validators, pagination, and cross-module orchestration.
- `Erp.Infrastructure`: `ErpDbContext` (PostgreSQL + Npgsql), Fluent API configurations, soft-delete global query filters, automatic audit logging, EF Core migrations, JWT & BCrypt security, and database seeding.
- `dotNetWebApi`: Versioned REST API (`/api/v1/...`), RBAC policies, Global `ProblemDetails` exception handling, Serilog structured logging, rate limiting, CORS, security headers, health checks, and OpenAPI + Scalar UI.

## ERP Modules & Cross-Module Integration
1. **Identity, RBAC & Audit Logs** (`/api/v1/auth`)
   - JWT Bearer authentication + SHA-256 hashed refresh tokens
   - Roles: `Admin`, `FinanceManager`, `InventoryManager`, `SalesManager`, `ProcurementManager`, `HrManager`, `Employee`
   - Automatic `AuditLog` persistence on entity create/update/soft-delete
2. **Inventory & Warehouse Management** (`/api/v1/inventory`)
   - Warehouses, Products, Stock Levels (on-hand, reserved, available), Stock Adjustments, Atomic Inter-Warehouse Transfers, Low-Stock Filtering, and Movement Ledger
3. **Procurement & Suppliers** (`/api/v1/procurement`)
   - Suppliers and Purchase Orders (`Draft -> Approved -> PartiallyReceived / Received -> Cancelled`)
   - Receiving goods automatically increments `StockLevel`, logs `StockMovement`, and posts a balanced **General Ledger** entry (Debit Inventory `1200`, Credit Accounts Payable `2000`)
4. **Sales, Customers & Invoicing** (`/api/v1/sales`)
   - Customers with credit-limit enforcement, Sales Orders (`Draft -> Confirmed -> Fulfilled -> Cancelled`), Invoices, and Payments
   - Confirming reserves stock; Fulfilling deducts stock, issues an Invoice, and posts balanced **AR / Revenue / Tax** and **COGS / Inventory** journal entries; Payments settle AR and Debit Cash (`1000`)
5. **Accounting & General Ledger** (`/api/v1/accounting`)
   - Chart of Accounts (seeded with standard accounts `1000`–`5100`), double-entry Journal Entries (create, post, reverse), Trial Balance, and Financial Summary
6. **HR & Payroll** (`/api/v1/hr`)
   - Departments, Employees, Leave Requests (submit, approve, reject), and Monthly Payroll Runs
   - Processing payroll generates payslips for active employees and posts balanced **Salaries Expense / Payroll Payable / Tax Payable** journal entries

## Quick Start

### Option 1: Docker Compose (API + PostgreSQL)
```bash
cp .env.example .env
docker compose up --build -d
```
API runs at `http://localhost:8080`:
- Scalar API Reference UI: `http://localhost:8080/scalar/v1`
- OpenAPI Spec: `http://localhost:8080/openapi/v1.json`
- Health Checks: `http://localhost:8080/health/live` and `http://localhost:8080/health/ready`

### Option 2: Local .NET Run (with PostgreSQL)
Ensure PostgreSQL is running (or start only Postgres via `docker compose up -d postgres`), then:
```bash
dotnet run
```
API runs at `http://localhost:5049` (or `https://localhost:7072` with `--launch-profile https`).

### Default Development Admin Credentials
Configured in `appsettings.Development.json` (override via `Seed__AdminEmail` / `Seed__AdminPassword` in production):
- **Email:** `admin@erp.local`
- **Password:** `Admin@12345!`

## Running Tests
```bash
dotnet test
```

## Database Migrations
```bash
dotnet ef migrations add <MigrationName> --project src/Erp.Infrastructure --startup-project dotNetWebApi.csproj --output-dir Persistence/Migrations
dotnet ef database update --project src/Erp.Infrastructure --startup-project dotNetWebApi.csproj
```

