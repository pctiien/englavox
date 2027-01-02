"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  getSrsQueue,
  reviewSrsCardApi,
  type ApiSrsNextIntervals,
} from "@/features/learner/api";
import { CheckIcon } from "@/shared/ui/Icons";

const RATINGS = [
  { value: 1 as const, label: "Lại", key: "again" as const },
  { value: 2 as const, label: "Khó", key: "hard" as const },
  { value: 3 as const, label: "Tốt", key: "good" as const },
  { value: 4 as const, label: "Dễ", key: "easy" as const },
];

export function DrillRatingPanel({
  mistakeId,
  intervals: suppliedIntervals,
  onRated,
}: {
  mistakeId: string;
  intervals?: ApiSrsNextIntervals | null;
  onRated?: () => void;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rated, setRated] = useState(false);

  const intervalsQuery = useQuery({
    queryKey: ["drill-srs-intervals", mistakeId],
    queryFn: async () => {
      const queue = await getSrsQueue({ source: "mistakes", mode: "all", limit: 100 });
      return (
        queue.items.find((item) => item.card_type === "mistake" && item.card_id === mistakeId)
          ?.next_intervals ?? null
      );
    },
    enabled: !suppliedIntervals && Boolean(mistakeId),
    staleTime: 10_000,
  });

  const intervals = suppliedIntervals ?? intervalsQuery.data ?? null;
  const review = useMutation({
    mutationFn: (rating: 1 | 2 | 3 | 4) =>
      reviewSrsCardApi({ card_type: "mistake", card_id: mistakeId, rating }),
    onSuccess: (data, rating) => {
      const label = RATINGS.find((item) => item.value === rating)?.label ?? "Đã ghi nhận";
      setError(null);
      setMessage(`Đã ghi nhận: ${label} · luyện lại sau ${data.next_interval_days} ngày`);
      setRated(true);
      onRated?.();
    },
    onError: () => {
      setError("Chưa ghi nhận được mức ôn. Thẻ vẫn giữ nguyên trong hàng đợi; vui lòng thử lại.");
    },
  });

  const choose = (rating: 1 | 2 | 3 | 4) => {
    if (review.isPending || rated) return;
    setMessage(null);
    setError(null);
    review.mutate(rating);
  };

  return (
    <div className="rating-prominent mt-4 border-t border-line pt-4">
      <div className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">
        Bạn thấy mức độ nhớ thế nào?
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Bạn có thể chọn ngay tại bước này để ghi nhận và bỏ qua các bước còn lại.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {RATINGS.map((item) => {
          const days = intervals?.[item.key];
          return (
            <button
              key={item.value}
              type="button"
              disabled={review.isPending || rated}
              onClick={() => choose(item.value)}
              aria-label={`${item.label}${
                days != null ? ` · luyện lại sau ${days} ngày` : ""
              } · ghi nhận lần ôn`}
              className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border border-line bg-surface px-2 py-2.5 text-center hover:border-brand hover:bg-brand-soft disabled:cursor-wait disabled:opacity-60"
            >
              <b className="text-[13px] font-extrabold text-ink">{item.label}</b>
              <small className="text-[10.5px] font-bold leading-tight text-muted">
                {days != null ? `Luyện lại sau ${days} ngày` : "Theo lịch ôn FSRS"}
              </small>
            </button>
          );
        })}
      </div>
      <div className="mt-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-[11px] leading-relaxed text-muted">
        {intervals ? (
          <>
            <CheckIcon size={13} className="mr-1 inline" /> Chọn mức nào, thẻ sẽ quay lại sau số
            ngày tương ứng. Ví dụ: Khó → luyện lại sau {intervals.hard} ngày.
          </>
        ) : (
          <>
            <CheckIcon size={13} className="mr-1 inline" /> Khoảng cách lần ôn kế tiếp do FSRS tính
            khi bạn chọn.
          </>
        )}
      </div>
      <div aria-live="polite" role="status" className="mt-2 min-h-[18px] text-xs font-semibold text-brand-deep">
        {message}
      </div>
      {error && (
        <div role="alert" className="mt-2 rounded-xl border border-danger/40 bg-danger-soft px-3 py-2 text-xs font-semibold text-danger">
          {error}
        </div>
      )}
    </div>
  );
}
