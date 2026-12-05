export function formatCurrency(value: number | null | undefined, currency = "USD"): string {
  const num = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  const num = typeof value === "number" && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(isoOrDateOnly: string | null | undefined): string {
  if (!isoOrDateOnly) return "—";
  // Handle YYYY-MM-DD (C# DateOnly) safely without UTC shift
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDateOnly)) {
    const [y, m, d] = isoOrDateOnly.split("-").map(Number);
    const local = new Date(y, m - 1, d);
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
    }).format(local);
  }
  const date = new Date(isoOrDateOnly);
  if (Number.isNaN(date.getTime())) return isoOrDateOnly;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
}

export function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}

