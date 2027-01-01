"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { CloseIcon } from "./Icons";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  kicker?: string;
  tone?: "brand" | "danger";
  children: ReactNode;
  footer?: ReactNode;
}

export function Dialog({ open, onClose, title, kicker, tone = "brand", children, footer }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener("cancel", handleCancel);
    return () => dialog.removeEventListener("cancel", handleCancel);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[540px] overflow-visible rounded-[20px] border border-line bg-surface p-0 text-ink shadow-[0_28px_70px_rgba(15,23,42,0.32)] backdrop:bg-slate-950/45"
    >
      <div className="p-6">
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            {kicker && (
              <div
                className={`mb-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.11em] ${
                  tone === "danger" ? "text-danger" : "text-brand-deep"
                }`}
              >
                {kicker}
              </div>
            )}
            <h2 id={titleId} className="text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-ink">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full border border-line bg-surface text-muted hover:bg-surface-2"
          >
            <CloseIcon size={13} />
          </button>
        </div>
        <div id={descriptionId} className="text-[13px] leading-relaxed text-muted">
          {children}
        </div>
        {footer && <div className="mt-5 flex flex-wrap items-center justify-end gap-2">{footer}</div>}
      </div>
    </dialog>
  );
}
