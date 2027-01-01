"use client";

import type { SubmissionStatus } from "@/shared/types";
import { CheckIcon } from "@/shared/ui/Icons";

const STEPS: { key: SubmissionStatus; label: string; hint: string }[] = [
  { key: "PENDING", label: "Nhận audio", hint: "Đang tải câu trả lời của bạn lên…" },
  {
    key: "PROCESSING_AUDIO",
    label: "Xử lý âm thanh",
    hint: "WhisperX đang nghe lại để tìm từ phát âm sai…",
  },
  {
    key: "GRADING_LLM",
    label: "Chấm bằng AI",
    hint: "AI đang chấm 4 tiêu chí IELTS…",
  },
  { key: "COMPLETED", label: "Hiển thị kết quả", hint: "" },
];

const ORDER: SubmissionStatus[] = ["PENDING", "PROCESSING_AUDIO", "GRADING_LLM", "COMPLETED"];

/**
 * Animated waiting state shown while the recording is uploaded and graded.
 * Uses the same brand illustrations as the rest of the app (waveform, floating
 * letters/IPA, pulsing mic ring) so the wait doesn't look like a dead page.
 */
export function GradingWait({ status }: { status: SubmissionStatus }) {
  const idx = Math.max(0, ORDER.indexOf(status));
  const step = STEPS[idx] ?? STEPS[0];

  return (
    <div className="rounded-card border border-line bg-surface p-6 lg:p-8 shadow-soft">
      <div className="relative overflow-hidden rounded-2xl bg-brand-soft/60 p-8 text-center">
        {/* floating brand decorations */}
        <span className="pointer-events-none absolute left-[12%] top-[14%] text-[34px] font-extrabold text-brand opacity-[.18] animate-floatY">
          A
        </span>
        <span className="pointer-events-none absolute right-[14%] top-[10%] text-[26px] font-extrabold text-amber-deep opacity-[.28] animate-floatY [animation-delay:-1.2s]">
          /iː/
        </span>
        <span className="pointer-events-none absolute left-[8%] bottom-[6%] text-[20px] font-bold text-brand opacity-[.16] animate-floatX">
          think
        </span>
        <span className="pointer-events-none absolute right-[8%] bottom-[6%] text-[20px] font-extrabold text-amber-deep opacity-[.16] animate-floatY [animation-delay:-2.4s]">
          /tʃæns/
        </span>

        <div className="relative mx-auto w-[110px] h-[110px] rounded-full bg-surface grid place-items-center shadow-soft">
          <span className="absolute inset-0 rounded-full border-2 border-brand opacity-60 animate-pulseRing" />
          <span className="wavebar text-brand" aria-hidden>
            <i /><i /><i /><i /><i />
          </span>
        </div>
        <p className="relative z-10 mt-5 inline-block rounded-xl bg-surface/80 px-4 py-2 text-lg font-extrabold text-ink">{step.hint}</p>

        {/* progress dots */}
        <div className="mt-4 flex items-center justify-center gap-2">
          {STEPS.slice(0, 3).map((s, i) => (
            <span
              key={s.key}
              className={`h-2 rounded-full transition-all ${
                i === idx ? "w-8 bg-brand" : i < idx ? "w-2 bg-brand" : "w-2 bg-surface-3"
              }`}
            />
          ))}
        </div>
      </div>

      <div className="mt-5">
        {STEPS.slice(0, 3).map((s, i) => {
          const done = i < idx;
          const now = i === idx;
          return (
            <div key={s.key} className="flex items-center gap-3 py-1.5 text-base">
              <span
                className={`w-6 h-6 rounded-full grid place-items-center text-[11px] font-bold ${
                  done ? "bg-brand text-white" : now ? "bg-brand-deep text-white animate-pulse" : "bg-surface-3 text-muted"
                }`}
              >
                {done ? <CheckIcon size={12} /> : i + 1}
              </span>
              <span className={done || now ? "font-semibold text-ink" : "text-muted"}>{s.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
