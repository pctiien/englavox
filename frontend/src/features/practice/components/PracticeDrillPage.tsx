"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getPracticeDrill, type ApiPracticeDrill } from "@/features/learner/api";
import { PageTitle } from "@/shared/ui/ui";
import { AlertTriangleIcon, SparklesIcon } from "@/shared/ui/Icons";
import { GrammarVocabularyDrill } from "./GrammarVocabularyDrill";
import { PronunciationDrill } from "./PronunciationDrill";
import { partParam } from "../lib/drill";

function titleFor(type?: ApiPracticeDrill["type"]) {
  if (type === "pronunciation") return "Luyện phát âm theo lỗi";
  if (type === "grammar") return "Luyện ngữ pháp theo lỗi";
  if (type === "vocabulary") return "Luyện từ vựng theo lỗi";
  return "Luyện theo lỗi";
}

export default function PracticeDrillPage({
  mistakeId,
  setParam,
}: {
  mistakeId: string;
  setParam: string | null;
}) {
  const set: "A" | "B" = setParam?.toUpperCase() === "B" ? "B" : "A";
  const query = useQuery({
    queryKey: ["practice-drill", mistakeId, set],
    queryFn: () => getPracticeDrill(mistakeId, set),
    enabled: Boolean(mistakeId),
    staleTime: 0,
  });
  const drill = query.data;

  if (query.isLoading) {
    return (
      <div className="practice-drill max-w-6xl" aria-busy="true">
        <PageTitle title="Đang chuẩn bị bài luyện" />
        <div className="rounded-card border border-line bg-surface p-6">
          <div className="skeleton h-5 w-44" />
          <div className="mt-4 skeleton h-8 w-2/3" />
          <div className="mt-3 skeleton h-4 w-full" />
          <div className="mt-2 skeleton h-4 w-4/5" />
          <div className="mt-6 skeleton h-14 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (query.isError || !drill) {
    return (
      <div className="practice-drill max-w-6xl">
        <PageTitle title="Luyện theo lỗi" />
        <div className="rounded-card border border-line bg-surface p-6" role="alert">
          <div className="flex items-center gap-2 text-base font-extrabold text-danger">
            <AlertTriangleIcon size={18} /> Chưa tải được bài luyện
          </div>
          <p className="mt-2 text-sm text-muted">
            Kết quả Speaking cũ không bị ảnh hưởng. Thử lại phần luyện mà không cần chấm lại bài.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
            >
              Thử lại
            </button>
            <Link
              href="/mistakes"
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink"
            >
              <AlertTriangleIcon size={15} /> Về Sổ lỗi
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="practice-drill max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle title={titleFor(drill.type)} />
          <p className="mt-1 text-sm text-muted">
            {drill.type === "pronunciation"
              ? `Từ lỗi “${drill.pronunciation?.original_word ?? ""}” · luyện đúng từ và cụm chứa âm sai`
              : drill.type === "grammar"
                ? `Bộ ${drill.set} · luyện đúng điểm ngữ pháp, không lặp lại câu cũ`
                : `Bộ ${drill.set} · chọn cách diễn đạt và dùng lại trong ngữ cảnh`}
          </p>
        </div>
        <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-extrabold text-brand-deep">
          {drill.type === "pronunciation"
            ? `Bước luyện · Bộ ${drill.set}`
            : `Bộ ${drill.set} · ${drill.questions.length} câu`}
        </span>
      </div>

      {!drill.available ? (
        <div className="rounded-card border border-line bg-surface p-8 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
            <SparklesIcon size={26} />
          </div>
          <h2 className="mt-3 text-lg font-extrabold text-ink">Chưa có bài luyện cho lỗi này</h2>
          <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
            {drill.unavailable_reason ??
              "Kết quả chấm gốc vẫn xem được đầy đủ. Bạn có thể lưu lỗi vào Sổ lỗi và quay lại sau."}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              href="/mistakes"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
            >
              <AlertTriangleIcon size={15} /> Về Sổ lỗi
            </Link>
            <Link
              href={`/practice?part=${partParam(drill.source_part)}&q=${encodeURIComponent(
                drill.source_question
              )}`}
              className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink"
            >
              Luyện câu khác
            </Link>
          </div>
        </div>
      ) : drill.type === "pronunciation" ? (
        <PronunciationDrill drill={drill} />
      ) : (
        <GrammarVocabularyDrill drill={drill} />
      )}
    </div>
  );
}
