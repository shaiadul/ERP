import React from "react";
import { cn } from "@/lib/utils/cn";

export type StatTone = "indigo" | "emerald" | "amber" | "rose" | "sky" | "neutral";

const iconToneClasses: Record<StatTone, string> = {
  indigo: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400",
  emerald: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
  amber: "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
  rose: "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400",
  sky: "bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400",
  neutral: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: React.ReactNode;
  tone?: StatTone;
  className?: string;
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "indigo",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-border-subtle bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex items-start justify-between gap-4",
        className
      )}
    >
      <div className="min-w-0">
        <p className="text-xs font-medium text-text-muted uppercase tracking-wider">{label}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-text-primary font-mono tabular-nums truncate">
          {value}
        </p>
        {hint && <p className="mt-1 text-xs text-text-secondary truncate">{hint}</p>}
      </div>
      {icon && (
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
            iconToneClasses[tone]
          )}
        >
          {icon}
        </div>
      )}
    </div>
  );
}

