"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  Building2,
  CalendarClock,
  Check,
  Plus,
  Users,
  X,
} from "lucide-react";
import { StatusBadge } from "@/components/erp/status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { DataTable, type DataColumn } from "@/components/ui/data-table";
import { Drawer } from "@/components/ui/drawer";
import { FormField, Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { extractErrorMessage } from "@/lib/api/client";
import { hrApi } from "@/lib/api/hr";
import { useAuth } from "@/lib/auth/auth-context";
import type {
  DepartmentDto,
  EmployeeDto,
  LeaveRequestDto,
  LeaveStatus,
  LeaveType,
  PayrollRunDto,
} from "@/lib/types/erp";
import { formatCurrency, formatDate, formatDateTime, todayDateInput } from "@/lib/utils/format";

type HrTab = "leaves" | "employees" | "departments" | "payroll";

export default function HrPage() {
  const { hasAnyRole } = useAuth();
  const canManageHr = hasAnyRole("HrManager");
  const canViewSensitiveHr = hasAnyRole("HrManager", "FinanceManager");
  const toast = useToast();

  const [tab, setTab] = useState<HrTab>("leaves");

  // Lookups
  const [allDepartments, setAllDepartments] = useState<DepartmentDto[]>([]);
  const [allEmployees, setAllEmployees] = useState<EmployeeDto[]>([]);

  // Leave Requests
  const [leaves, setLeaves] = useState<LeaveRequestDto[]>([]);
  const [leavesTotal, setLeavesTotal] = useState(0);
  const [leavesTotalPages, setLeavesTotalPages] = useState(1);
  const [leavesPage, setLeavesPage] = useState(1);
  const [leaveStatus, setLeaveStatus] = useState<LeaveStatus | "">("");
  const [leavesLoading, setLeavesLoading] = useState(true);
  const [leavesError, setLeavesError] = useState<string | null>(null);

  // Employees
  const [employees, setEmployees] = useState<EmployeeDto[]>([]);
  const [empTotal, setEmpTotal] = useState(0);
  const [empTotalPages, setEmpTotalPages] = useState(1);
  const [empPage, setEmpPage] = useState(1);
  const [empSearch, setEmpSearch] = useState("");
  const [empDeptId, setEmpDeptId] = useState("");
  const [empLoading, setEmpLoading] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);

  // Departments
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [deptTotal, setDeptTotal] = useState(0);
  const [deptTotalPages, setDeptTotalPages] = useState(1);
  const [deptPage, setDeptPage] = useState(1);
  const [deptSearch, setDeptSearch] = useState("");
  const [deptLoading, setDeptLoading] = useState(false);
  const [deptError, setDeptError] = useState<string | null>(null);

  // Payroll Runs
  const [payrolls, setPayrolls] = useState<PayrollRunDto[]>([]);
  const [payTotal, setPayTotal] = useState(0);
  const [payTotalPages, setPayTotalPages] = useState(1);
  const [payPage, setPayPage] = useState(1);
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [selectedPayroll, setSelectedPayroll] = useState<PayrollRunDto | null>(null);

  // Modals
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [deptCode, setDeptCode] = useState("");
  const [deptName, setDeptName] = useState("");
  const [deptDesc, setDeptDesc] = useState("");
  const [savingDept, setSavingDept] = useState(false);

  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [empNum, setEmpNum] = useState("");
  const [empFirst, setEmpFirst] = useState("");
  const [empLast, setEmpLast] = useState("");
  const [empEmail, setEmpEmail] = useState("");
  const [empPhone, setEmpPhone] = useState("");
  const [empDept, setEmpDept] = useState("");
  const [empTitle, setEmpTitle] = useState("");
  const [empHireDate, setEmpHireDate] = useState(todayDateInput());
  const [empSalary, setEmpSalary] = useState("6000");
  const [savingEmp, setSavingEmp] = useState(false);

  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [lvEmployeeId, setLvEmployeeId] = useState("");
  const [lvType, setLvType] = useState<LeaveType>("Annual");
  const [lvStart, setLvStart] = useState(todayDateInput());
  const [lvEnd, setLvEnd] = useState(todayDateInput());
  const [lvReason, setLvReason] = useState("");
  const [savingLeave, setSavingLeave] = useState(false);

  const [payrollModalOpen, setPayrollModalOpen] = useState(false);
  const [prYear, setPrYear] = useState(String(new Date().getFullYear()));
  const [prMonth, setPrMonth] = useState(String(new Date().getMonth() + 1));
  const [prTax, setPrTax] = useState("15");
  const [savingPayroll, setSavingPayroll] = useState(false);

  const loadLookups = useCallback(async () => {
    try {
      const deptRes = await hrApi.listDepartments({ page: 1, pageSize: 100 });
      setAllDepartments(deptRes.items);
      if (canViewSensitiveHr) {
        const empRes = await hrApi.listEmployees({ page: 1, pageSize: 100 });
        setAllEmployees(empRes.items);
      }
    } catch {
      // handled per tab
    }
  }, [canViewSensitiveHr]);

  const loadLeaves = useCallback(async () => {
    setLeavesLoading(true);
    setLeavesError(null);
    try {
      const res = await hrApi.listLeaveRequests({
        page: leavesPage,
        pageSize: 15,
        status: leaveStatus || undefined,
      });
      setLeaves(res.items);
      setLeavesTotal(res.totalCount);
      setLeavesTotalPages(res.totalPages);
    } catch (err) {
      setLeavesError(extractErrorMessage(err));
    } finally {
      setLeavesLoading(false);
    }
  }, [leavesPage, leaveStatus]);

  const loadEmployees = useCallback(async () => {
    if (!canViewSensitiveHr) return;
    setEmpLoading(true);
    setEmpError(null);
    try {
      const res = await hrApi.listEmployees({
        page: empPage,
        pageSize: 15,
        search: empSearch,
        departmentId: empDeptId || undefined,
      });
      setEmployees(res.items);
      setEmpTotal(res.totalCount);
      setEmpTotalPages(res.totalPages);
    } catch (err) {
      setEmpError(extractErrorMessage(err));
    } finally {
      setEmpLoading(false);
    }
  }, [canViewSensitiveHr, empPage, empSearch, empDeptId]);

  const loadDepartments = useCallback(async () => {
    setDeptLoading(true);
    setDeptError(null);
    try {
      const res = await hrApi.listDepartments({
        page: deptPage,
        pageSize: 15,
        search: deptSearch,
      });
      setDepartments(res.items);
      setDeptTotal(res.totalCount);
      setDeptTotalPages(res.totalPages);
    } catch (err) {
      setDeptError(extractErrorMessage(err));
    } finally {
      setDeptLoading(false);
    }
  }, [deptPage, deptSearch]);

  const loadPayrolls = useCallback(async () => {
    if (!canViewSensitiveHr) return;
    setPayLoading(true);
    setPayError(null);
    try {
      const res = await hrApi.listPayrollRuns({ page: payPage, pageSize: 15 });
      setPayrolls(res.items);
      setPayTotal(res.totalCount);
      setPayTotalPages(res.totalPages);
    } catch (err) {
      setPayError(extractErrorMessage(err));
    } finally {
      setPayLoading(false);
    }
  }, [canViewSensitiveHr, payPage]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadLookups();
    });
  }, [loadLookups]);

  useEffect(() => {
    queueMicrotask(() => {
      if (tab === "leaves") void loadLeaves();
      if (tab === "employees") void loadEmployees();
      if (tab === "departments") void loadDepartments();
      if (tab === "payroll") void loadPayrolls();
    });
  }, [tab, loadLeaves, loadEmployees, loadDepartments, loadPayrolls]);

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDept(true);
    try {
      await hrApi.createDepartment({
        code: deptCode,
        name: deptName,
        description: deptDesc || undefined,
      });
      toast.success("Department created", `${deptCode.toUpperCase()} — ${deptName}`);
      setDeptModalOpen(false);
      setDeptCode("");
      setDeptName("");
      setDeptDesc("");
      await Promise.all([loadDepartments(), loadLookups()]);
    } catch (err) {
      toast.error("Failed to create department", extractErrorMessage(err));
    } finally {
      setSavingDept(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEmp(true);
    try {
      await hrApi.createEmployee({
        employeeNumber: empNum,
        firstName: empFirst,
        lastName: empLast,
        email: empEmail,
        phone: empPhone || undefined,
        departmentId: empDept,
        jobTitle: empTitle,
        hireDate: empHireDate,
        baseSalary: Number(empSalary),
      });
      toast.success("Employee onboarded", `${empFirst} ${empLast} added.`);
      setEmpModalOpen(false);
      setEmpNum("");
      setEmpFirst("");
      setEmpLast("");
      setEmpEmail("");
      setEmpPhone("");
      setEmpTitle("");
      await Promise.all([loadEmployees(), loadLookups()]);
    } catch (err) {
      toast.error("Failed to create employee", extractErrorMessage(err));
    } finally {
      setSavingEmp(false);
    }
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLeave(true);
    try {
      await hrApi.submitLeaveRequest({
        employeeId: lvEmployeeId,
        leaveType: lvType,
        startDate: lvStart,
        endDate: lvEnd,
        reason: lvReason || undefined,
      });
      toast.success("Leave request submitted", "Sent to HR for review.");
      setLeaveModalOpen(false);
      setLvReason("");
      await loadLeaves();
    } catch (err) {
      toast.error("Failed to submit leave request", extractErrorMessage(err));
    } finally {
      setSavingLeave(false);
    }
  };

  const handleReviewLeave = async (id: string, approve: boolean) => {
    try {
      if (approve) {
        await hrApi.approveLeaveRequest(id);
        toast.success("Leave Approved");
      } else {
        await hrApi.rejectLeaveRequest(id);
        toast.info("Leave Rejected");
      }
      await loadLeaves();
    } catch (err) {
      toast.error("Review failed", extractErrorMessage(err));
    }
  };

  const handleRunPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayroll(true);
    try {
      const run = await hrApi.processPayroll({
        periodYear: Number(prYear),
        periodMonth: Number(prMonth),
        defaultTaxDeductionPercent: Number(prTax),
      });
      toast.success(
        "Payroll Processed",
        `Generated ${run.payslips.length} payslips and posted Salaries GL journal.`
      );
      setPayrollModalOpen(false);
      setSelectedPayroll(run);
      await loadPayrolls();
    } catch (err) {
      toast.error("Payroll run failed", extractErrorMessage(err));
    } finally {
      setSavingPayroll(false);
    }
  };

  const leaveColumns: DataColumn<LeaveRequestDto>[] = [
    {
      key: "employee",
      header: "Employee",
      render: (l) => <span className="font-medium text-text-primary">{l.employeeName}</span>,
    },
    {
      key: "type",
      header: "Leave Type",
      render: (l) => <StatusBadge status={l.leaveType} />,
    },
    {
      key: "dates",
      header: "Duration",
      render: (l) => (
        <span className="font-mono text-xs text-text-secondary">
          {formatDate(l.startDate)} → {formatDate(l.endDate)}
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (l) => (
        <span className="text-xs text-text-secondary truncate max-w-xs block">
          {l.reason || "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (l) => <StatusBadge status={l.status} />,
    },
    ...(canManageHr
      ? [
          {
            key: "actions",
            header: "Review",
            align: "right" as const,
            render: (l: LeaveRequestDto) =>
              l.status === "Pending" ? (
                <div className="inline-flex items-center gap-1.5">
                  <Button
                    size="xs"
                    variant="success"
                    leftIcon={<Check className="h-3 w-3" />}
                    onClick={() => void handleReviewLeave(l.id, true)}
                  >
                    Approve
                  </Button>
                  <Button
                    size="xs"
                    variant="danger"
                    leftIcon={<X className="h-3 w-3" />}
                    onClick={() => void handleReviewLeave(l.id, false)}
                  >
                    Reject
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-text-muted">
                  {l.reviewedBy ? `By ${l.reviewedBy}` : "Reviewed"}
                </span>
              ),
          },
        ]
      : []),
  ];

  const employeeColumns: DataColumn<EmployeeDto>[] = [
    {
      key: "empNum",
      header: "Employee #",
      render: (e) => (
        <span className="font-mono text-xs font-semibold text-accent-text">
          {e.employeeNumber}
        </span>
      ),
    },
    {
      key: "name",
      header: "Full Name",
      render: (e) => (
        <div>
          <p className="font-medium text-text-primary">
            {e.firstName} {e.lastName}
          </p>
          <p className="text-xs text-text-muted">{e.email}</p>
        </div>
      ),
    },
    {
      key: "department",
      header: "Department",
      render: (e) => (
        <div>
          <p className="text-xs font-medium text-text-primary">{e.departmentName}</p>
          <p className="text-[11px] text-text-muted">{e.jobTitle}</p>
        </div>
      ),
    },
    {
      key: "hireDate",
      header: "Hire Date",
      render: (e) => (
        <span className="text-xs text-text-secondary">{formatDate(e.hireDate)}</span>
      ),
    },
    {
      key: "salary",
      header: "Base Salary",
      align: "right",
      render: (e) => (
        <span className="font-mono font-semibold tabular-nums">
          {formatCurrency(e.baseSalary)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (e) => <StatusBadge status={e.status} />,
    },
  ];

  const deptColumns: DataColumn<DepartmentDto>[] = [
    {
      key: "code",
      header: "Code",
      render: (d) => (
        <span className="font-mono text-xs font-semibold text-accent-text">{d.code}</span>
      ),
    },
    {
      key: "name",
      header: "Department Name",
      render: (d) => <span className="font-medium text-text-primary">{d.name}</span>,
    },
    {
      key: "desc",
      header: "Description",
      render: (d) => (
        <span className="text-xs text-text-secondary">{d.description || "—"}</span>
      ),
    },
    {
      key: "count",
      header: "Headcount",
      align: "right",
      render: (d) => (
        <span className="font-mono font-semibold tabular-nums">{d.employeeCount}</span>
      ),
    },
  ];

  const payrollColumns: DataColumn<PayrollRunDto>[] = [
    {
      key: "period",
      header: "Pay Period",
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-accent-text">
          {r.periodYear}-{String(r.periodMonth).padStart(2, "0")}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "payslips",
      header: "Payslips",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">{r.payslips.length}</span>
      ),
    },
    {
      key: "gross",
      header: "Total Gross",
      align: "right",
      render: (r) => (
        <span className="font-mono tabular-nums">{formatCurrency(r.totalGross)}</span>
      ),
    },
    {
      key: "deductions",
      header: "Tax / Deductions",
      align: "right",
      render: (r) => (
        <span className="font-mono text-rose-600 dark:text-rose-400 tabular-nums">
          -{formatCurrency(r.totalDeductions)}
        </span>
      ),
    },
    {
      key: "net",
      header: "Total Net Pay",
      align: "right",
      render: (r) => (
        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
          {formatCurrency(r.totalNet)}
        </span>
      ),
    },
    {
      key: "processed",
      header: "Processed At",
      render: (r) => (
        <span className="text-xs text-text-muted">{formatDateTime(r.processedAtUtc)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Human Capital & Payroll"
        title="HR, Leave & Payroll"
        description="Onboard employees, manage departments, review leave requests, and run monthly payroll with automatic GL posting."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
              onClick={() => {
                setLvEmployeeId(allEmployees[0]?.id ?? "");
                setLeaveModalOpen(true);
              }}
            >
              Submit Leave
            </Button>
            {canManageHr && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => setDeptModalOpen(true)}
                >
                  New Department
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setEmpDept(allDepartments[0]?.id ?? "");
                    setEmpModalOpen(true);
                  }}
                >
                  Add Employee
                </Button>
              </>
            )}
            {canViewSensitiveHr && (
              <Button
                size="sm"
                leftIcon={<Banknote className="h-4 w-4" />}
                onClick={() => setPayrollModalOpen(true)}
              >
                Run Payroll
              </Button>
            )}
          </>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            id: "leaves",
            label: "Leave Requests",
            count: leavesTotal || undefined,
            icon: <CalendarClock className="h-4 w-4" />,
          },
          ...(canViewSensitiveHr
            ? [
                {
                  id: "employees" as const,
                  label: "Employees",
                  count: empTotal || allEmployees.length || undefined,
                  icon: <Users className="h-4 w-4" />,
                },
              ]
            : []),
          {
            id: "departments",
            label: "Departments",
            count: deptTotal || allDepartments.length || undefined,
            icon: <Building2 className="h-4 w-4" />,
          },
          ...(canViewSensitiveHr
            ? [
                {
                  id: "payroll" as const,
                  label: "Payroll Runs",
                  count: payTotal || undefined,
                  icon: <Banknote className="h-4 w-4" />,
                },
              ]
            : []),
        ]}
      />

      {tab === "leaves" && (
        <DataTable
          columns={leaveColumns}
          data={leaves}
          getRowKey={(l) => l.id}
          loading={leavesLoading}
          error={leavesError}
          toolbarExtra={
            <Select
              value={leaveStatus}
              onChange={(e) => {
                setLeaveStatus(e.target.value as LeaveStatus | "");
                setLeavesPage(1);
              }}
              className="h-8.5 w-40 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </Select>
          }
          onRefresh={() => void loadLeaves()}
          page={leavesPage}
          totalPages={leavesTotalPages}
          totalCount={leavesTotal}
          pageSize={15}
          onPageChange={setLeavesPage}
        />
      )}

      {tab === "employees" && canViewSensitiveHr && (
        <DataTable
          columns={employeeColumns}
          data={employees}
          getRowKey={(e) => e.id}
          loading={empLoading}
          error={empError}
          search={empSearch}
          onSearchChange={(v) => {
            setEmpSearch(v);
            setEmpPage(1);
          }}
          searchPlaceholder="Search employee #, name, or email..."
          toolbarExtra={
            <Select
              value={empDeptId}
              onChange={(e) => {
                setEmpDeptId(e.target.value);
                setEmpPage(1);
              }}
              className="h-8.5 w-48 text-xs"
            >
              <option value="">All Departments</option>
              {allDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </Select>
          }
          onRefresh={() => void loadEmployees()}
          page={empPage}
          totalPages={empTotalPages}
          totalCount={empTotal}
          pageSize={15}
          onPageChange={setEmpPage}
        />
      )}

      {tab === "departments" && (
        <DataTable
          columns={deptColumns}
          data={departments}
          getRowKey={(d) => d.id}
          loading={deptLoading}
          error={deptError}
          search={deptSearch}
          onSearchChange={(v) => {
            setDeptSearch(v);
            setDeptPage(1);
          }}
          searchPlaceholder="Search department code or name..."
          onRefresh={() => void loadDepartments()}
          page={deptPage}
          totalPages={deptTotalPages}
          totalCount={deptTotal}
          pageSize={15}
          onPageChange={setDeptPage}
        />
      )}

      {tab === "payroll" && canViewSensitiveHr && (
        <DataTable
          columns={payrollColumns}
          data={payrolls}
          getRowKey={(r) => r.id}
          loading={payLoading}
          error={payError}
          onRowClick={(r) => setSelectedPayroll(r)}
          onRefresh={() => void loadPayrolls()}
          page={payPage}
          totalPages={payTotalPages}
          totalCount={payTotal}
          pageSize={15}
          onPageChange={setPayPage}
        />
      )}

      {/* Payroll Payslips Drawer */}
      <Drawer
        open={Boolean(selectedPayroll)}
        onClose={() => setSelectedPayroll(null)}
        title={
          selectedPayroll
            ? `Payroll Run ${selectedPayroll.periodYear}-${String(
                selectedPayroll.periodMonth
              ).padStart(2, "0")}`
            : ""
        }
        subtitle={
          selectedPayroll
            ? `${selectedPayroll.payslips.length} employee payslips processed`
            : undefined
        }
        widthClass="max-w-2xl"
      >
        {selectedPayroll && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-border-subtle p-3.5 bg-surface-muted/40">
                <p className="text-xs text-text-muted">Total Gross</p>
                <p className="mt-1 font-mono text-base font-semibold text-text-primary">
                  {formatCurrency(selectedPayroll.totalGross)}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle p-3.5 bg-surface-muted/40">
                <p className="text-xs text-text-muted">Deductions</p>
                <p className="mt-1 font-mono text-base font-semibold text-rose-600 dark:text-rose-400">
                  -{formatCurrency(selectedPayroll.totalDeductions)}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle p-3.5 bg-surface-muted/40">
                <p className="text-xs text-text-muted">Total Net</p>
                <p className="mt-1 font-mono text-base font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatCurrency(selectedPayroll.totalNet)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-surface-muted/60 border-b border-border-subtle">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold text-text-muted">
                      Employee
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-text-muted">
                      Base
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-text-muted">
                      Deductions
                    </th>
                    <th className="px-3 py-2 text-right font-semibold text-text-muted">
                      Net Pay
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {selectedPayroll.payslips.map((ps) => (
                    <tr key={ps.id}>
                      <td className="px-3 py-2.5">
                        <span className="font-mono font-semibold text-accent-text mr-1.5">
                          {ps.employeeNumber}
                        </span>
                        <span className="text-text-primary font-medium">
                          {ps.employeeName}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {formatCurrency(ps.baseSalary)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                        -{formatCurrency(ps.deductions)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(ps.netPay)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create Department Modal */}
      <Modal
        open={deptModalOpen}
        onClose={() => setDeptModalOpen(false)}
        title="Create Department"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeptModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="dept-form" loading={savingDept}>
              Create Department
            </Button>
          </>
        }
      >
        <form id="dept-form" onSubmit={handleCreateDepartment} className="space-y-4">
          <FormField label="Department Code" required>
            <Input
              required
              maxLength={20}
              value={deptCode}
              onChange={(e) => setDeptCode(e.target.value)}
              placeholder="ENG"
            />
          </FormField>
          <FormField label="Department Name" required>
            <Input
              required
              maxLength={150}
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="Platform Engineering"
            />
          </FormField>
          <FormField label="Description">
            <Input
              value={deptDesc}
              onChange={(e) => setDeptDesc(e.target.value)}
              placeholder="Core systems & product development"
            />
          </FormField>
        </form>
      </Modal>

      {/* Create Employee Modal */}
      <Modal
        open={empModalOpen}
        onClose={() => setEmpModalOpen(false)}
        title="Onboard Employee"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setEmpModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="emp-form" loading={savingEmp}>
              Create Employee
            </Button>
          </>
        }
      >
        <form id="emp-form" onSubmit={handleCreateEmployee} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Employee Number" required>
              <Input
                required
                maxLength={30}
                value={empNum}
                onChange={(e) => setEmpNum(e.target.value)}
                placeholder="EMP-001"
              />
            </FormField>
            <FormField label="Department" required>
              <Select
                required
                value={empDept}
                onChange={(e) => setEmpDept(e.target.value)}
              >
                <option value="">Select department...</option>
                {allDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="First Name" required>
              <Input
                required
                maxLength={100}
                value={empFirst}
                onChange={(e) => setEmpFirst(e.target.value)}
                placeholder="Alex"
              />
            </FormField>
            <FormField label="Last Name" required>
              <Input
                required
                maxLength={100}
                value={empLast}
                onChange={(e) => setEmpLast(e.target.value)}
                placeholder="Morgan"
              />
            </FormField>
            <FormField label="Work Email" required>
              <Input
                type="email"
                required
                value={empEmail}
                onChange={(e) => setEmpEmail(e.target.value)}
                placeholder="alex.morgan@erp.local"
              />
            </FormField>
            <FormField label="Phone">
              <Input
                value={empPhone}
                onChange={(e) => setEmpPhone(e.target.value)}
                placeholder="+1-555-0188"
              />
            </FormField>
            <FormField label="Job Title" required>
              <Input
                required
                maxLength={150}
                value={empTitle}
                onChange={(e) => setEmpTitle(e.target.value)}
                placeholder="Senior Systems Engineer"
              />
            </FormField>
            <FormField label="Hire Date" required>
              <Input
                type="date"
                required
                value={empHireDate}
                onChange={(e) => setEmpHireDate(e.target.value)}
              />
            </FormField>
            <FormField label="Monthly Base Salary" required>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={empSalary}
                onChange={(e) => setEmpSalary(e.target.value)}
              />
            </FormField>
          </div>
        </form>
      </Modal>

      {/* Submit Leave Request Modal */}
      <Modal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        title="Submit Leave Request"
        footer={
          <>
            <Button variant="outline" onClick={() => setLeaveModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="leave-form" loading={savingLeave}>
              Submit Request
            </Button>
          </>
        }
      >
        <form id="leave-form" onSubmit={handleSubmitLeave} className="space-y-4">
          <FormField
            label={allEmployees.length > 0 ? "Employee" : "Employee ID (UUID)"}
            required
          >
            {allEmployees.length > 0 ? (
              <Select
                required
                value={lvEmployeeId}
                onChange={(e) => setLvEmployeeId(e.target.value)}
              >
                <option value="">Select employee...</option>
                {allEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeNumber} — {emp.firstName} {emp.lastName}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                required
                value={lvEmployeeId}
                onChange={(e) => setLvEmployeeId(e.target.value)}
                placeholder="Paste Employee UUID"
              />
            )}
          </FormField>
          <FormField label="Leave Type" required>
            <Select
              value={lvType}
              onChange={(e) => setLvType(e.target.value as LeaveType)}
            >
              <option value="Annual">Annual Leave</option>
              <option value="Sick">Sick Leave</option>
              <option value="Unpaid">Unpaid Leave</option>
            </Select>
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Start Date" required>
              <Input
                type="date"
                required
                value={lvStart}
                onChange={(e) => setLvStart(e.target.value)}
              />
            </FormField>
            <FormField label="End Date" required>
              <Input
                type="date"
                required
                min={lvStart}
                value={lvEnd}
                onChange={(e) => setLvEnd(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Reason">
            <Textarea
              value={lvReason}
              onChange={(e) => setLvReason(e.target.value)}
              placeholder="Optional note for HR reviewer"
            />
          </FormField>
        </form>
      </Modal>

      {/* Run Payroll Modal */}
      <Modal
        open={payrollModalOpen}
        onClose={() => setPayrollModalOpen(false)}
        title="Process Monthly Payroll Run"
        description="Generates payslips for all Active employees and posts Salaries / Payroll Payable / Tax Payable journals."
        footer={
          <>
            <Button variant="outline" onClick={() => setPayrollModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="payroll-form" loading={savingPayroll}>
              Process Payroll
            </Button>
          </>
        }
      >
        <form id="payroll-form" onSubmit={handleRunPayroll} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Period Year" required>
              <Input
                type="number"
                min="2000"
                max="2100"
                required
                value={prYear}
                onChange={(e) => setPrYear(e.target.value)}
              />
            </FormField>
            <FormField label="Period Month (1–12)" required>
              <Input
                type="number"
                min="1"
                max="12"
                required
                value={prMonth}
                onChange={(e) => setPrMonth(e.target.value)}
              />
            </FormField>
          </div>
          <FormField label="Default Tax Withholding (%)" required>
            <Input
              type="number"
              step="0.5"
              min="0"
              max="60"
              required
              value={prTax}
              onChange={(e) => setPrTax(e.target.value)}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
