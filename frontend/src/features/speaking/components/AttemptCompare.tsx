"use client";

import Link from "next/link";
import type { SubmissionResult } from "@/shared/types";
import { AlertTriangleIcon, CheckIcon, SparklesIcon } from "@/shared/ui/Icons";

const CRITERIA = [
  { key: "fluency_coherence", label: "Trôi chảy" },
  { key: "lexical_resource", label: "Từ vựng" },
  { key: "grammatical_range_accuracy", label: "Ngữ pháp" },
  { key: "pronunciation", label: "Phát âm" },
] as const;

type CriterionKey = (typeof CRITERIA)[number]["key"];

function round1(value: number) {
  return Math.round(value * 10) / 10;
}

function deltaText(delta: number) {
  if (delta > 0) return `+${delta.toFixed(1)}`;
  return delta.toFixed(1);
}

function deltaClass(delta: number) {
  if (delta > 0) return "text-brand-deep bg-brand-soft";
  if (delta < 0) return "text-danger bg-danger-soft";
  return "text-muted bg-surface-3";
}

function criterionLabel(key?: string | null) {
  return CRITERIA.find((criterion) => criterion.key === key)?.label ?? null;
}

export function AttemptCompare({
  older,
  newer,
  olderLabel = "Lần trước",
  newerLabel = "Lần này",
  olderJobId,
  criterionKey,
  fixTitle,
}: {
  older: SubmissionResult;
  newer: SubmissionResult;
  olderLabel?: string;
  newerLabel?: string;
  olderJobId?: string | null;
  criterionKey?: string | null;
  fixTitle?: string | null;
}) {
  const oldScores = older.grading.scores;
  const newScores = newer.grading.scores;
  const overallDelta = round1(newScores.overall - oldScores.overall);
  const selected = CRITERIA.find((criterion) => criterion.key === criterionKey) ?? null;
  const selectedDelta = selected
    ? round1(newScores[selected.key] - oldScores[selected.key])
    : null;
  const changedLabel = selected?.label ?? "Band tổng";
  const changedDelta = selectedDelta ?? overallDelta;

  return (
    <section className="space-y-4" aria-label="So sánh lần luyện trước và lần luyện lại">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-card border border-line bg-surface p-4">
          <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">{olderLabel}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <b className="text-[30px] font-extrabold leading-none text-ink tabular">
              {oldScores.overall.toFixed(1)}
            </b>
            <small className="text-xs font-semibold text-muted">Band tổng</small>
          </div>
        </div>
        <div className="rounded-card border border-brand/30 bg-brand-soft/40 p-4">
          <div className="text-[11px] font-bold uppercase tracking-[.08em] text-brand-deep">{newerLabel}</div>
          <div className="mt-1 flex items-baseline gap-2">
            <b className="text-[30px] font-extrabold leading-none text-ink tabular">
              {newScores.overall.toFixed(1)}
            </b>
            <small className="text-xs font-semibold text-muted">Band tổng</small>
            <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-extrabold ${deltaClass(overallDelta)}`}>
              {deltaText(overallDelta)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,.9fr)]">
        <div className="rounded-card border border-line bg-surface p-4 lg:p-5">
          <h3 className="text-[15px] font-extrabold text-ink">Điểm theo tiêu chí</h3>
          <p className="mt-1 text-xs text-muted">
            Giá trị tuyệt đối và chênh lệch sau một lần luyện lại.
          </p>
          <div className="mt-4 space-y-2">
            {CRITERIA.map((criterion) => {
              const before = oldScores[criterion.key];
              const after = newScores[criterion.key];
              const delta = round1(after - before);
              const highlighted = selected?.key === criterion.key;
              return (
                <div
                  key={criterion.key}
                  className={`grid grid-cols-[1fr_auto_auto_auto] items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                    highlighted ? "border-amber/50 bg-amber-soft/40" : "border-line bg-surface-2"
                  }`}
                >
                  <span className="font-bold text-ink">{criterion.label}</span>
                  <span className="text-muted tabular">{before.toFixed(1)}</span>
                  <span className="text-muted">→</span>
                  <span className="flex items-center gap-2">
                    <b className="text-ink tabular">{after.toFixed(1)}</b>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold ${deltaClass(delta)}`}>
                      {deltaText(delta)}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
            So sánh dùng giá trị tuyệt đối và delta; một lần luyện lại là tín hiệu, chưa phải kết luận.
            Không có chỉ số WPM hay khoảng dừng mới được tạo ở H2.
          </p>
        </div>

        <aside className="rounded-card border border-line bg-surface p-4 lg:p-5">
          <h3 className="text-[15px] font-extrabold text-ink">Điều đã thay đổi</h3>
          <div
            className={`mt-3 flex items-start gap-3 rounded-xl border p-3 ${
              changedDelta > 0 ? "border-brand/30 bg-brand-soft/40" : "border-line bg-surface-2"
            }`}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface text-brand-deep">
              {changedDelta > 0 ? <CheckIcon size={18} /> : <SparklesIcon size={18} />}
            </span>
            <div className="min-w-0">
              <div className="text-[10.5px] font-extrabold uppercase tracking-[.08em] text-muted">
                {selected ? "Kết quả của việc đã chọn" : "Band tổng"}
              </div>
              <div className="mt-1 text-sm font-extrabold text-ink">
                {changedDelta > 0
                  ? `Đã cải thiện: ${fixTitle ?? changedLabel}`
                  : `Chưa thấy cải thiện: ${fixTitle ?? changedLabel}`}
              </div>
              <div className="mt-1 text-xs text-muted">
                {changedLabel} thay đổi {deltaText(changedDelta)} sau một lần luyện lại.
                {selected ? " Lỗi vẫn nằm trong lịch ôn để củng cố." : ""}
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {olderJobId && (
              <Link
                href={`/history?view=${encodeURIComponent(olderJobId)}`}
                className="rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white"
              >
                Xem bài chấm cũ
              </Link>
            )}
            <Link
              href="/mistakes"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink"
            >
              <AlertTriangleIcon size={14} /> Mở Sổ lỗi
            </Link>
          </div>
        </aside>
      </div>
    </section>
  );
}
