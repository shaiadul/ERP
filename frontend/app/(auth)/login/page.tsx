"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, KeyRound, Lock, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { extractErrorMessage } from "@/lib/api/client";
import { useAuth } from "@/lib/auth/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isLoading } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace("/");
    }
  }, [isAuthenticated, isLoading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      toast.success("Welcome back", `Signed in as ${user.fullName}`);
      router.replace("/");
    } catch (err) {
      const msg = extractErrorMessage(err);
      setError(msg);
      toast.error("Authentication failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDevAdmin = () => {
    setEmail("admin@erp.local");
    setPassword("Admin@12345!");
    setError(null);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-canvas">
      {/* Left Enterprise Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-sidebar p-12 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(79,70,229,0.28),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.14),transparent_50%)]" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-950/50">
            <Building2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight">NexusERP</span>
            <p className="text-xs text-slate-400">Enterprise Resource Planning</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Unified Operations & General Ledger
          </div>
          <h1 className="text-4xl font-semibold tracking-tight leading-tight">
            One unified command center for your entire enterprise.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Manage warehouses, procurement workflows, sales invoicing, automated double-entry
            accounting, HR & payroll runs, and full RBAC audit trails in real time.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              { label: "Inventory & WMS", desc: "Real-time stock & transfers" },
              { label: "Order-to-Cash", desc: "Credit checks & invoicing" },
              { label: "General Ledger", desc: "Auto-posted trial balance" },
              { label: "HR & Payroll", desc: "Leaves & monthly payslips" },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5"
              >
                <p className="text-xs font-semibold text-white">{item.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          Connected to ASP.NET Core 10 Web API (`/api/v1`)
        </p>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex items-center gap-2.5 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-base font-semibold text-text-primary">NexusERP</span>
          </div>

          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-text-primary">
              Sign in to your workspace
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary">
              Authenticate with your enterprise ERP credentials to continue.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-border-subtle bg-surface p-6 shadow-sm space-y-4"
          >
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                {error}
              </div>
            )}

            <FormField label="Work Email" htmlFor="login-email" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <Input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="admin@erp.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                />
              </div>
            </FormField>

            <FormField label="Password" htmlFor="login-password" required>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <Input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                />
              </div>
            </FormField>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={submitting}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Sign In
            </Button>

            <div className="pt-2 border-t border-border-subtle flex items-center justify-between gap-3">
              <div className="text-[11px] text-text-muted">
                Dev seed account:{" "}
                <span className="font-mono text-text-secondary">admin@erp.local</span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={fillDevAdmin}
                leftIcon={<Sparkles className="h-3 w-3 text-accent" />}
              >
                Use Dev Admin
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

