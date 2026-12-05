"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Boxes,
  Building2,
  ChevronRight,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sun,
  Users,
  X,
} from "lucide-react";
import { authApi } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth/auth-context";
import { useTheme } from "@/lib/theme/theme-context";
import type { ErpRole } from "@/lib/types/erp";
import { cn } from "@/lib/utils/cn";
import { Badge } from "@/components/ui/badge";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  roles?: ErpRole[];
  section: "Core" | "Operations" | "Finance & People" | "Governance";
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Executive Overview",
    href: "/",
    icon: LayoutDashboard,
    section: "Core",
  },
  {
    label: "Inventory & Warehouses",
    href: "/inventory",
    icon: Boxes,
    section: "Operations",
  },
  {
    label: "Procurement & POs",
    href: "/procurement",
    icon: ShoppingBag,
    section: "Operations",
  },
  {
    label: "Sales & Invoicing",
    href: "/sales",
    icon: ShoppingCart,
    section: "Operations",
  },
  {
    label: "General Ledger",
    href: "/accounting",
    icon: Landmark,
    roles: ["Admin", "FinanceManager"],
    section: "Finance & People",
  },
  {
    label: "HR & Payroll",
    href: "/hr",
    icon: Users,
    section: "Finance & People",
  },
  {
    label: "Users & Audit Logs",
    href: "/admin",
    icon: ShieldCheck,
    roles: ["Admin"],
    section: "Governance",
  },
];

const SECTIONS: NavItem["section"][] = ["Core", "Operations", "Finance & People", "Governance"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, isAuthenticated, logout, hasAnyRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    let active = true;
    authApi
      .checkHealth()
      .then((res) => {
        if (active) setApiOnline(res.status === "Healthy");
      })
      .catch(() => {
        if (active) setApiOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-accent/15 flex items-center justify-center animate-pulse">
            <Building2 className="h-5 w-5 text-accent" />
          </div>
          <p className="text-sm text-text-muted">Loading Enterprise Workspace...</p>
        </div>
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || hasAnyRole(...item.roles)
  );

  const initials = user.fullName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-sidebar text-slate-200 select-none">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-md shadow-indigo-950/50">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">NexusERP</p>
            <p className="text-[11px] text-slate-400">Enterprise Suite v1</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {SECTIONS.map((section) => {
          const items = visibleNav.filter((i) => i.section === section);
          if (items.length === 0) return null;
          return (
            <div key={section}>
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {section}
              </p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active =
                    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-all",
                        active
                          ? "bg-indigo-600/20 text-white border border-indigo-500/30 shadow-xs"
                          : "text-slate-300 hover:bg-sidebar-hover hover:text-white border border-transparent"
                      )}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={cn(
                            "h-4 w-4 transition-colors",
                            active ? "text-indigo-400" : "text-slate-400 group-hover:text-slate-200"
                          )}
                        />
                        {item.label}
                      </span>
                      {active && <ChevronRight className="h-3.5 w-3.5 text-indigo-400" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* Footer / User Profile */}
      <div className="border-t border-slate-800/80 p-3.5 space-y-3">
        <div className="flex items-center gap-3 rounded-xl bg-slate-900/90 border border-slate-800 p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-semibold text-indigo-300 border border-indigo-500/30">
            {initials || "ER"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{user.fullName}</p>
            <p className="truncate text-[11px] text-slate-400">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1 px-0.5">
          {user.roles.map((r) => (
            <span
              key={r}
              className="rounded-md bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300"
            >
              {r}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.replace("/login");
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-rose-950/50 hover:text-rose-200 hover:border-rose-800/60 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 border-r border-slate-800/40 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-slate-950/60 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="w-68 h-full shadow-2xl">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border-subtle bg-surface/90 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-text-secondary hover:bg-surface-muted cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted">
              <span className="font-medium text-text-primary">Workspace</span>
              <span>/</span>
              <span className="capitalize">
                {pathname === "/" ? "Executive Overview" : pathname.replace("/", "")}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {apiOnline !== null && (
              <Badge tone={apiOnline ? "emerald" : "rose"} dot>
                <Activity className="h-3 w-3" />
                {apiOnline ? "API Connected" : "API Offline"}
              </Badge>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

