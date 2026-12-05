"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, Plus, ShieldAlert, ShieldCheck, UserCog, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type DataColumn } from "@/components/ui/data-table";
import { FormField, Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { authApi } from "@/lib/api/auth";
import { extractErrorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-context";
import { ERP_ROLES, type AuditLogDto, type ErpRole, type UserDto } from "@/lib/types/erp";
import { cn } from "@/lib/utils/cn";
import { formatDateTime } from "@/lib/utils/format";

type AdminTab = "users" | "audit";

export default function AdminPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("Admin");
  const toast = useToast();

  const [tab, setTab] = useState<AdminTab>("users");

  // Users state
  const [users, setUsers] = useState<UserDto[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [usersTotalPages, setUsersTotalPages] = useState(1);
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearch, setUsersSearch] = useState("");
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState<string | null>(null);

  // Audit logs state
  const [logs, setLogs] = useState<AuditLogDto[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [logsTotalPages, setLogsTotalPages] = useState(1);
  const [logsPage, setLogsPage] = useState(1);
  const [logsSearch, setLogsSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);

  // Create user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRoles, setNewRoles] = useState<ErpRole[]>(["Employee"]);

  // Edit roles modal
  const [editingUser, setEditingUser] = useState<UserDto | null>(null);
  const [editRoles, setEditRoles] = useState<ErpRole[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [savingRoles, setSavingRoles] = useState(false);

  // Audit detail modal
  const [selectedLog, setSelectedLog] = useState<AuditLogDto | null>(null);

  const loadUsers = useCallback(async () => {
    if (!isAdmin) return;
    setUsersLoading(true);
    setUsersError(null);
    try {
      const res = await authApi.listUsers({
        page: usersPage,
        pageSize: 15,
        search: usersSearch,
      });
      setUsers(res.items);
      setUsersTotal(res.totalCount);
      setUsersTotalPages(res.totalPages);
    } catch (err) {
      setUsersError(extractErrorMessage(err));
    } finally {
      setUsersLoading(false);
    }
  }, [isAdmin, usersPage, usersSearch]);

  const loadAuditLogs = useCallback(async () => {
    if (!isAdmin) return;
    setLogsLoading(true);
    setLogsError(null);
    try {
      const res = await authApi.listAuditLogs({
        page: logsPage,
        pageSize: 20,
        search: logsSearch,
        entityName: entityFilter || undefined,
      });
      setLogs(res.items);
      setLogsTotal(res.totalCount);
      setLogsTotalPages(res.totalPages);
    } catch (err) {
      setLogsError(extractErrorMessage(err));
    } finally {
      setLogsLoading(false);
    }
  }, [isAdmin, logsPage, logsSearch, entityFilter]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadUsers();
    });
  }, [loadUsers]);

  useEffect(() => {
    if (tab === "audit") {
      queueMicrotask(() => {
        void loadAuditLogs();
      });
    }
  }, [tab, loadAuditLogs]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center dark:border-rose-900/50 dark:bg-rose-950/30">
        <ShieldAlert className="mx-auto h-8 w-8 text-rose-600 dark:text-rose-400" />
        <h2 className="mt-3 text-base font-semibold text-text-primary">Admin Access Required</h2>
        <p className="mt-1 text-sm text-text-secondary">
          User management and audit logs are restricted to users with the Admin role.
        </p>
      </div>
    );
  }

  const toggleRoleInList = (role: ErpRole, list: ErpRole[], setter: (v: ErpRole[]) => void) => {
    if (list.includes(role)) {
      if (list.length === 1) return; // Require at least 1 role per FluentValidation
      setter(list.filter((r) => r !== role));
    } else {
      setter([...list, role]);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await authApi.registerUser({
        email: newEmail,
        fullName: newFullName,
        password: newPassword,
        roles: newRoles,
      });
      toast.success("User created", `${newFullName} (${newEmail}) registered.`);
      setCreateOpen(false);
      setNewFullName("");
      setNewEmail("");
      setNewPassword("");
      setNewRoles(["Employee"]);
      await loadUsers();
    } catch (err) {
      toast.error("Failed to create user", extractErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleSaveRoles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSavingRoles(true);
    try {
      await authApi.updateUserRoles(editingUser.id, {
        roles: editRoles,
        isActive: editActive,
      });
      toast.success("Permissions updated", `Updated roles for ${editingUser.email}`);
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      toast.error("Update failed", extractErrorMessage(err));
    } finally {
      setSavingRoles(false);
    }
  };

  const userColumns: DataColumn<UserDto>[] = [
    {
      key: "fullName",
      header: "User",
      render: (u) => (
        <div>
          <p className="font-medium text-text-primary">{u.fullName}</p>
          <p className="text-xs text-text-muted">{u.email}</p>
        </div>
      ),
    },
    {
      key: "roles",
      header: "Assigned Roles",
      render: (u) => (
        <div className="flex flex-wrap gap-1">
          {u.roles.map((r) => (
            <Badge key={r} tone={r === "Admin" ? "indigo" : "neutral"}>
              {r}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (u) => (
        <Badge tone={u.isActive ? "emerald" : "rose"} dot>
          {u.isActive ? "Active" : "Suspended"}
        </Badge>
      ),
    },
    {
      key: "createdAt",
      header: "Created",
      render: (u) => (
        <span className="text-xs text-text-muted">{formatDateTime(u.createdAtUtc)}</span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (u) => (
        <Button
          size="xs"
          variant="outline"
          leftIcon={<UserCog className="h-3.5 w-3.5" />}
          onClick={() => {
            setEditingUser(u);
            setEditRoles(u.roles.length > 0 ? [...u.roles] : ["Employee"]);
            setEditActive(u.isActive);
          }}
        >
          Manage Roles
        </Button>
      ),
    },
  ];

  const auditColumns: DataColumn<AuditLogDto>[] = [
    {
      key: "timestamp",
      header: "Timestamp",
      render: (l) => (
        <span className="font-mono text-xs text-text-secondary whitespace-nowrap">
          {formatDateTime(l.timestampUtc)}
        </span>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (l) => (
        <span className="text-xs font-medium text-text-primary">
          {l.userEmail || l.userId || "System"}
        </span>
      ),
    },
    {
      key: "action",
      header: "Action",
      render: (l) => (
        <Badge
          tone={
            l.action.toLowerCase().includes("delete")
              ? "rose"
              : l.action.toLowerCase().includes("add") || l.action.toLowerCase().includes("create")
              ? "emerald"
              : "sky"
          }
        >
          {l.action}
        </Badge>
      ),
    },
    {
      key: "entity",
      header: "Entity",
      render: (l) => (
        <div>
          <span className="font-medium text-xs text-text-primary">{l.entityName}</span>
          <p className="font-mono text-[11px] text-text-muted truncate max-w-[180px]">
            {l.entityId}
          </p>
        </div>
      ),
    },
    {
      key: "changes",
      header: "Details",
      align: "right",
      render: (l) =>
        l.changesJson ? (
          <Button
            size="xs"
            variant="ghost"
            leftIcon={<Eye className="h-3.5 w-3.5" />}
            onClick={() => setSelectedLog(l)}
          >
            Inspect JSON
          </Button>
        ) : (
          <span className="text-xs text-text-muted">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance & Security"
        title="Users, RBAC & Audit Logs"
        description="Provision ERP accounts, manage role-based permissions, and inspect immutable change logs."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setCreateOpen(true)}
          >
            Register User
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          {
            id: "users",
            label: "ERP Users",
            count: usersTotal,
            icon: <Users className="h-4 w-4" />,
          },
          {
            id: "audit",
            label: "Audit Trail",
            count: logsTotal || undefined,
            icon: <ShieldCheck className="h-4 w-4" />,
          },
        ]}
      />

      {tab === "users" ? (
        <DataTable
          columns={userColumns}
          data={users}
          getRowKey={(u) => u.id}
          loading={usersLoading}
          error={usersError}
          search={usersSearch}
          onSearchChange={(v) => {
            setUsersSearch(v);
            setUsersPage(1);
          }}
          searchPlaceholder="Search by name or email..."
          onRefresh={() => void loadUsers()}
          page={usersPage}
          totalPages={usersTotalPages}
          totalCount={usersTotal}
          pageSize={15}
          onPageChange={setUsersPage}
        />
      ) : (
        <DataTable
          columns={auditColumns}
          data={logs}
          getRowKey={(l) => l.id}
          loading={logsLoading}
          error={logsError}
          search={logsSearch}
          onSearchChange={(v) => {
            setLogsSearch(v);
            setLogsPage(1);
          }}
          searchPlaceholder="Search actor, entity, or action..."
          toolbarExtra={
            <Input
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setLogsPage(1);
              }}
              placeholder="Filter entity (e.g. Product)"
              className="h-8.5 w-48 text-xs"
            />
          }
          onRefresh={() => void loadAuditLogs()}
          page={logsPage}
          totalPages={logsTotalPages}
          totalCount={logsTotal}
          pageSize={20}
          onPageChange={setLogsPage}
        />
      )}

      {/* Register User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Register ERP User"
        description="Provision a new account with one or more functional ERP roles."
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="register-user-form" loading={creating}>
              Create Account
            </Button>
          </>
        }
      >
        <form id="register-user-form" onSubmit={handleCreateUser} className="space-y-4">
          <FormField label="Full Name" required>
            <Input
              required
              maxLength={200}
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="Jane Doe"
            />
          </FormField>
          <FormField label="Work Email" required>
            <Input
              type="email"
              required
              maxLength={256}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="jane.doe@company.com"
            />
          </FormField>
          <FormField label="Initial Password" hint="Minimum 8 characters" required>
            <Input
              type="password"
              required
              minLength={8}
              maxLength={128}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
            />
          </FormField>
          <FormField label="Assigned Roles" required>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {ERP_ROLES.map((role) => {
                const selected = newRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRoleInList(role, newRoles, setNewRoles)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-accent bg-accent-soft text-accent-text"
                        : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted"
                    )}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </FormField>
        </form>
      </Modal>

      {/* Edit Roles Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Manage User Access"
        description={editingUser ? `${editingUser.fullName} (${editingUser.email})` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button type="submit" form="edit-roles-form" loading={savingRoles}>
              Save Permissions
            </Button>
          </>
        }
      >
        <form id="edit-roles-form" onSubmit={handleSaveRoles} className="space-y-4">
          <FormField label="Account Status">
            <label className="inline-flex items-center gap-2.5 text-sm text-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={editActive}
                onChange={(e) => setEditActive(e.target.checked)}
                className="h-4 w-4 rounded border-border-strong accent-indigo-600"
              />
              <span>Account is Active</span>
            </label>
          </FormField>

          <FormField label="Roles" required>
            <div className="grid grid-cols-2 gap-2 pt-1">
              {ERP_ROLES.map((role) => {
                const selected = editRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRoleInList(role, editRoles, setEditRoles)}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                      selected
                        ? "border-accent bg-accent-soft text-accent-text"
                        : "border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted"
                    )}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </FormField>
        </form>
      </Modal>

      {/* Audit Log JSON Modal */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? `Audit Log — ${selectedLog.entityName}` : "Audit Details"}
        description={
          selectedLog
            ? `${selectedLog.action} by ${selectedLog.userEmail ?? "System"} at ${formatDateTime(
                selectedLog.timestampUtc
              )}`
            : undefined
        }
        size="lg"
      >
        {selectedLog && (
          <pre className="rounded-xl border border-border-subtle bg-surface-muted p-4 text-xs font-mono text-text-primary overflow-x-auto whitespace-pre-wrap break-words">
            {(() => {
              try {
                return JSON.stringify(JSON.parse(selectedLog.changesJson ?? "{}"), null, 2);
              } catch {
                return selectedLog.changesJson ?? "";
              }
            })()}
          </pre>
        )}
      </Modal>
    </div>
  );
}
