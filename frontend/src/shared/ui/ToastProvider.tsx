"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CheckIcon, CloseIcon } from "./Icons";

type ToastVariant = "success" | "error";

export interface ToastOptions {
  title: string;
  description?: string;
  variant?: ToastVariant;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const showToast = useCallback((options: ToastOptions) => {
    const id = ++nextId.current;
    setToasts((current) => [...current, { ...options, id }].slice(-4));
    window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }, 6000);
  }, []);

  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-3 z-[80] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-5 sm:w-[360px]"
        style={{ bottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        {toasts.map((toast) => {
          const isError = toast.variant === "error";
          return (
            <div
              key={toast.id}
              role={isError ? "alert" : "status"}
              aria-atomic="true"
              className="pointer-events-auto flex w-full items-start gap-2.5 rounded-[13px] border border-line bg-surface p-3.5 shadow-[0_12px_34px_rgba(15,23,42,0.15)]"
            >
              <span
                className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full ${
                  isError ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand-deep"
                }`}
              >
                {isError ? <CloseIcon size={13} /> : <CheckIcon size={13} />}
              </span>
              <div className="min-w-0">
                <div className="text-[12.5px] font-extrabold text-ink">{toast.title}</div>
                {toast.description && (
                  <div className="mt-0.5 text-[11.5px] leading-snug text-muted">{toast.description}</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
