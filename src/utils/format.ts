import type { CurrencyCode } from "@/types/cloudwise";

export function formatCurrency(
  amountUsd: number,
  currency: CurrencyCode = "USD",
  exchangeRateToInr = 84,
  options?: { maximumFractionDigits?: number; compact?: boolean }
): string {
  const value = currency === "INR" ? amountUsd * exchangeRateToInr : amountUsd;
  const maxFrac = options?.maximumFractionDigits ?? (value >= 1000 ? 0 : 2);

  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    notation: options?.compact ? "compact" : "standard",
    maximumFractionDigits: maxFrac,
    minimumFractionDigits: options?.compact ? 0 : Math.min(maxFrac, 0),
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatPercent(value: number, digits = 1): string {
  return `${(Number.isFinite(value) ? value : 0).toFixed(digits)}%`;
}

export function formatRelativeDate(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function extractErrorMessage(err: unknown, fallback = "An unexpected error occurred."): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err.trim()) return err;
  return fallback;
}
