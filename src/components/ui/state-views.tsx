import * as React from "react";
import { AlertCircle, CheckCircle2, Info, Inbox } from "lucide-react";
import { cn } from "@/utils/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-200/75", className)} />;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-12 text-center",
        className
      )}
    >
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  title = "Something went wrong",
  message,
  action,
  className,
}: {
  title?: string;
  message: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between rounded-xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-red-900",
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
        <div className="space-y-0.5">
          <p className="text-xs font-semibold">{title}</p>
          <p className="text-xs text-red-800/90 leading-relaxed">{message}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function InfoBanner({
  title,
  message,
  tone = "info",
  action,
  className,
}: {
  title: string;
  message: string;
  tone?: "info" | "success" | "warning";
  action?: React.ReactNode;
  className?: string;
}) {
  const styles = {
    info: "border-blue-200 bg-blue-50/90 text-blue-950",
    success: "border-emerald-200 bg-emerald-50/90 text-emerald-950",
    warning: "border-amber-200 bg-amber-50/90 text-amber-950",
  }[tone];

  const icon =
    tone === "success" ? (
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
    ) : tone === "warning" ? (
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
    ) : (
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
    );

  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between rounded-xl border px-4 py-3.5",
        styles,
        className
      )}
    >
      <div className="flex items-start gap-2.5">
        {icon}
        <div className="space-y-0.5">
          <p className="text-xs font-semibold">{title}</p>
          <p className="text-xs opacity-90 leading-relaxed">{message}</p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
