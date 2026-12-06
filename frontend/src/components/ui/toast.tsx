import * as React from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

import { IconButton } from "@/components/ui/button";
import { ToastContext, type ToastItem, type ToastTone } from "@/components/ui/toast-context";
import { cn } from "@/lib/utils";

const DEFAULT_TOAST_DURATION_MS = 4500;

const TONE_STYLES: Record<
  ToastTone,
  { container: string; icon: React.ComponentType<{ className?: string }> }
> = {
  success: {
    container: "border-status-success-border bg-status-success-bg text-status-success-fg",
    icon: CheckCircle2,
  },
  warning: {
    container: "border-status-warning-border bg-status-warning-bg text-status-warning-fg",
    icon: AlertTriangle,
  },
  error: {
    container: "border-status-danger-border bg-status-danger-bg text-status-danger-fg",
    icon: AlertCircle,
  },
  info: {
    container: "border-status-info-border bg-status-info-bg text-status-info-fg",
    icon: Info,
  },
};

export interface ToastProps {
  item: ToastItem;
  onDismiss: (id: string) => void;
}

export function ToastBanner({ item, onDismiss }: ToastProps) {
  const style = TONE_STYLES[item.tone];
  const Icon = style.icon;

  return (
    <div
      role={item.tone === "error" || item.tone === "warning" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto flex w-full max-w-[420px] items-start gap-2.5 rounded-[var(--radius-md)] border px-3.5 py-2.5 shadow-[var(--shadow-modal)]",
        style.container,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-[18px] font-medium">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-[12px] leading-[16px] opacity-90">{item.description}</p>
        )}
      </div>
      <IconButton
        aria-label="Dismiss notification"
        size="icon-sm"
        variant="ghost"
        onClick={() => onDismiss(item.id)}
        className="size-6 shrink-0 text-current hover:bg-black/5"
      >
        <X className="size-3.5" />
      </IconButton>
    </div>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const timersRef = React.useRef<Map<string, number>>(new Map());

  const dismiss = React.useCallback((id: string) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAll = React.useCallback(() => {
    timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    timersRef.current.clear();
    setToasts([]);
  }, []);

  const toast = React.useCallback(
    (options: Omit<ToastItem, "id">): string => {
      const id =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const next: ToastItem = { ...options, id };
      setToasts((prev) => [...prev.slice(-3), next]);

      const duration = options.durationMs ?? DEFAULT_TOAST_DURATION_MS;
      if (duration > 0) {
        const timerId = window.setTimeout(() => {
          dismiss(id);
        }, duration);
        timersRef.current.set(id, timerId);
      }
      return id;
    },
    [dismiss],
  );

  React.useEffect(() => clearAll, [clearAll]);

  const value = React.useMemo(
    () => ({ toasts, toast, dismiss, clearAll }),
    [toasts, toast, dismiss, clearAll],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-[420px] flex-col gap-2"
      >
        {toasts.map((item) => (
          <ToastBanner key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
