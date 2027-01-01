"use client";

import type { ReactNode } from "react";
import { AlertTriangleIcon } from "@/shared/ui/Icons";
import { Card, Skeleton } from "@/shared/ui/ui";

export function HistoryListSkeleton({
  label,
  rows = 3,
}: {
  label: string;
  rows?: number;
}) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden className="space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <Card key={index} className="flex items-center gap-3.5 px-[18px] py-[15px]">
            <Skeleton className="h-[42px] w-[42px] shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function HistoryState({
  title,
  description,
  action,
  error = false,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  error?: boolean;
}) {
  return (
    <Card>
      <div
        role={error ? "alert" : undefined}
        className="px-[18px] pb-[30px] pt-[26px] text-center"
      >
        <span
          className={`mx-auto mb-3.5 grid h-[58px] w-[58px] place-items-center rounded-full ${
            error ? "bg-danger-soft text-danger" : "bg-brand-soft text-brand-deep"
          }`}
        >
          <AlertTriangleIcon size={25} />
        </span>
        <h3 className="text-[15px] font-extrabold tracking-[-0.01em] text-ink">{title}</h3>
        <p className="mx-auto mt-1.5 mb-3.5 max-w-[330px] text-[12.5px] leading-relaxed text-muted">
          {description}
        </p>
        {action}
      </div>
    </Card>
  );
}
