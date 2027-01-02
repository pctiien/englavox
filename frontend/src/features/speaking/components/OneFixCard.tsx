"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { getOneFix } from "@/features/learner/api";
import { trackEvent } from "@/features/learner/events";
import { AlertTriangleIcon, CheckIcon, ListIcon, MicIcon, SparklesIcon, VocabIcon } from "@/shared/ui/Icons";

const RULE_VERSION = "h2-one-fix-v1";

function typeLabel(type: string | null | undefined) {
  if (type === "pronunciation") return "Phát âm";
  if (type === "grammar") return "Ngữ pháp";
  if (type === "vocabulary") return "Từ vựng";
  return "Gợi ý";
}

function typeIcon(type: string | null | undefined) {
  if (type === "pronunciation") return <MicIcon size={16} />;
  if (type === "vocabulary") return <VocabIcon size={16} />;
  return <ListIcon size={16} />;
}

function partParam(part?: string | null) {
  if (part === "Part 2") return "2";
  if (part === "Part 3") return "3";
  return "1";
}

function evidenceChips(data: Awaited<ReturnType<typeof getOneFix>>) {
  const evidence = data.evidence ?? {};
  const chips: string[] = [];
  if (typeof evidence.ipa === "string" && evidence.ipa) chips.push(evidence.ipa);
  if (typeof evidence.score === "number") chips.push(`${evidence.score}/100`);
  if (data.type === "pronunciation" && evidence.priority === true) chips.push("Từ ưu tiên");
  if (data.type === "grammar" && typeof evidence.original_sentence === "string") {
    chips.push("Câu gốc trong bài");
  }
  if (data.type === "vocabulary" && typeof evidence.suggested === "string") {
    chips.push(`Gợi ý: ${evidence.suggested}`);
  }
  if (data.occurrences > 1) chips.push(`Lặp lại ${data.occurrences} lần`);
  return chips.slice(0, 4);
}

export function OneFixCard({
  sourceJobId,
  part,
  question,
  entry = "result",
}: {
  sourceJobId?: string;
  part?: string | null;
  question?: string | null;
  entry?: "result" | "history";
}) {
  const trackedFor = useRef<string | null>(null);
  const query = useQuery({
    queryKey: ["one-fix", sourceJobId],
    queryFn: () => getOneFix(sourceJobId as string),
    enabled: Boolean(sourceJobId),
    staleTime: 30_000,
    retry: 1,
  });

  useEffect(() => {
    const data = query.data;
    if (!data || !sourceJobId || trackedFor.current === sourceJobId) return;
    trackedFor.current = sourceJobId;
    trackEvent("feedback_viewed", {
      result_id: sourceJobId,
      has_fix: data.has_fix,
      ...(data.type ? { fix_type: data.type } : {}),
      rule_version: RULE_VERSION,
      entry,
    });
  }, [query.data, sourceJobId, entry]);

  if (!sourceJobId) return null;

  if (query.isLoading) {
    return (
      <article
        className="rounded-card border border-line bg-surface p-5"
        aria-label="Đang tải một việc cần sửa"
        aria-busy="true"
      >
        <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">
          <SparklesIcon size={14} /> Một việc cần sửa
        </div>
        <div className="mt-4 skeleton h-6 w-2/3" />
        <div className="mt-3 skeleton h-4 w-full" />
        <div className="mt-2 skeleton h-4 w-4/5" />
        <div className="mt-5 flex gap-2">
          <div className="skeleton h-10 w-48 rounded-xl" />
          <div className="skeleton h-10 w-32 rounded-xl" />
        </div>
      </article>
    );
  }

  if (query.isError) {
    return (
      <article
        className="rounded-card border border-line bg-surface p-5"
        aria-label="Chưa tải được gợi ý"
      >
        <div className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">
          Một việc cần sửa
        </div>
        <p className="mt-2 text-sm text-muted">
          Chưa tải được gợi ý. Kết quả chấm vẫn đầy đủ và có thể xem Sổ lỗi.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-surface-3"
          >
            Thử lại
          </button>
          <Link
            href="/mistakes"
            className="rounded-xl bg-brand-soft px-4 py-2 text-sm font-bold text-brand-deep"
          >
            Mở Sổ lỗi
          </Link>
        </div>
      </article>
    );
  }

  const data = query.data;
  if (!data) return null;
  const chips = evidenceChips(data);

  if (!data.has_fix) {
    return (
      <article
        className="rounded-card border border-brand/30 bg-brand-soft/40 p-5"
        aria-label="Không có việc bắt buộc"
      >
        <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.08em] text-brand-deep">
          <CheckIcon size={14} /> Không có việc bắt buộc
        </div>
        <div className="mt-3 flex flex-wrap items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-brand-deep">
            <CheckIcon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[17px] font-extrabold text-ink">
              Không có lỗi nghiêm trọng trong lần này
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Chưa có lỗi nào trong các lỗi đang mở gắn với lần làm này. Bạn có thể tiếp tục luyện
              câu khác, hoặc xem Sổ lỗi để ôn lại các lỗi cũ.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-muted">
                0 việc cần sửa
              </span>
              <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-muted">
                Không có gợi ý bắt buộc
              </span>
            </div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/practice?part=${partParam(part)}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
          >
            <MicIcon size={15} /> Tiếp tục luyện câu khác
          </Link>
          <Link
            href="/mistakes"
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink"
          >
            <AlertTriangleIcon size={15} /> Xem Sổ lỗi
          </Link>
          <details className="self-center">
            <summary className="cursor-pointer text-xs font-bold text-brand-deep">Vì sao không có gợi ý?</summary>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">
              Gợi ý chỉ chọn lỗi đang mở có trong lần làm này. Nếu chưa có lỗi nào được chuẩn hoá từ
              kết quả, hệ thống không tạo lỗi và không thay đổi điểm.
            </p>
          </details>
        </div>
      </article>
    );
  }

  return (
    <article
      className="rounded-card border border-amber/40 bg-surface p-5"
      aria-label="Một việc cần sửa"
    >
      <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.08em] text-amber-deep">
        <SparklesIcon size={14} /> Một việc cần sửa
      </div>
      <div className="mt-3 flex flex-wrap items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-soft text-amber-deep">
          {typeIcon(data.type)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-extrabold text-ink">{data.title}</h2>
            <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[11px] font-extrabold text-amber-deep">
              {typeLabel(data.type)}
            </span>
            <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
              1 việc duy nhất
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-ink">{data.why}</p>
          {chips.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted"
                >
                  {chip}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link
          href={`/practice?part=${partParam(data.source_part ?? part)}&q=${encodeURIComponent(
            data.source_question ?? question ?? ""
          )}&retry=${encodeURIComponent(sourceJobId)}&fix=${encodeURIComponent(data.mistake_id ?? "")}`}
          onClick={() =>
            trackEvent("fix_selected", {
              result_id: sourceJobId,
              fix_id: data.mistake_id,
              fix_type: data.type,
              rule_version: RULE_VERSION,
              entry,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-deep"
        >
          <SparklesIcon size={15} /> Luyện lại với một việc này
        </Link>
        <Link
          href="/mistakes"
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink hover:bg-surface-3"
        >
          <AlertTriangleIcon size={15} /> Mở Sổ lỗi
        </Link>
        <details className="self-center">
          <summary className="cursor-pointer text-xs font-bold text-brand-deep">Vì sao gợi ý này?</summary>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-muted">
            Gợi ý chọn lỗi đang mở lặp lại nhiều nhất trước, rồi ưu tiên phát âm, điểm thấp hơn và
            lần gặp gần nhất. Cùng dữ liệu luôn cho cùng một gợi ý; hệ thống không nhờ AI chọn hộ.
          </p>
        </details>
      </div>
    </article>
  );
}
