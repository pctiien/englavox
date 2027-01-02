"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getSrsQueue,
  reviewSrsCardApi,
  type ApiSrsCard,
} from "@/features/learner/api";
import { trackEvent } from "@/features/learner/events";
import { Card } from "@/shared/ui/ui";
import { EnglaVoxMascot } from "@/shared/ui/EnglaVoxMascot";
import {
  AlertTriangleIcon,
  CheckIcon,
  MicIcon,
  PlayIcon,
  SparklesIcon,
  VocabIcon,
} from "@/shared/ui/Icons";
import { GRAMMAR_QUESTIONS } from "@/features/flashcard/lib/grammar";

type QueueMode = "due" | "all";
type SourceFilter = "all" | "phrases" | "mistakes";

const SOURCE_OPTIONS: { value: SourceFilter; label: string }[] = [
  { value: "all", label: "Tất cả nguồn" },
  { value: "phrases", label: "Từ đã lưu" },
  { value: "mistakes", label: "Lỗi cần sửa" },
];

const RATINGS = [
  { value: 1 as const, label: "Lại", key: "again" as const },
  { value: 2 as const, label: "Khó", key: "hard" as const },
  { value: 3 as const, label: "Tốt", key: "good" as const },
  { value: 4 as const, label: "Dễ", key: "easy" as const },
];

function cardKey(card: Pick<ApiSrsCard, "card_type" | "card_id">) {
  return `${card.card_type}:${card.card_id}`;
}

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  window.speechSynthesis.speak(utterance);
}

function cardTypeLabel(card: ApiSrsCard) {
  if (card.card_type === "phrase") return "Từ đã lưu";
  const evidence = card.evidence ?? {};
  if (typeof evidence.word === "string" || typeof evidence.ipa === "string") return "Phát âm";
  if (typeof evidence.original_sentence === "string" || typeof evidence.corrected_sentence === "string") {
    return "Ngữ pháp";
  }
  if (typeof evidence.suggested === "string" || typeof evidence.original === "string") return "Từ vựng";
  return "Lỗi cần sửa";
}

function typeIcon(card: ApiSrsCard) {
  const label = cardTypeLabel(card);
  if (card.card_type === "phrase") return <VocabIcon size={14} />;
  if (label === "Phát âm") return <MicIcon size={14} />;
  if (label === "Từ vựng") return <VocabIcon size={14} />;
  if (label === "Ngữ pháp") return null;
  return <AlertTriangleIcon size={14} />;
}

function typeChipClass(card: ApiSrsCard) {
  const label = cardTypeLabel(card);
  if (label === "Phát âm") {
    return "bg-[#f3e8ff] text-[#6d28d9] dark:bg-[#2e1065] dark:text-[#c4b5fd]";
  }
  if (label === "Ngữ pháp") {
    return "bg-[#eff6ff] text-[#1d4ed8] dark:bg-[#172554] dark:text-[#93c5fd]";
  }
  if (label === "Từ vựng" || card.card_type === "phrase") {
    return "bg-[#fff7ed] text-[#b45309] dark:bg-[#431e11] dark:text-[#fdba74]";
  }
  return "bg-surface-3 text-muted";
}

function partParam(part: string | null | undefined) {
  if (part === "Part 2") return "2";
  if (part === "Part 3") return "3";
  return "1";
}

function mistakeTypeWire(card: ApiSrsCard) {
  const label = cardTypeLabel(card);
  if (label === "Phát âm") return "pronunciation";
  if (label === "Ngữ pháp") return "grammar";
  if (label === "Từ vựng") return "vocabulary";
  return "mistake";
}

function evidenceChips(card: ApiSrsCard) {
  const evidence = card.evidence ?? {};
  const chips: string[] = [];
  if (typeof evidence.ipa === "string" && evidence.ipa) chips.push(evidence.ipa);
  if (typeof evidence.score === "number") chips.push(`${evidence.score}/100`);
  if (typeof evidence.detected_phonemes === "string" && evidence.detected_phonemes) {
    chips.push(evidence.detected_phonemes);
  }
  if (card.occurrences > 1) chips.push(`Lặp lại ${card.occurrences} lần`);
  if (typeof evidence.suggested === "string") chips.push(`Gợi ý: ${evidence.suggested}`);
  return chips.slice(0, 4);
}

function elapsedLabel(card: ApiSrsCard) {
  if (card.is_new) return "Thẻ mới";
  if (!card.due_at) return "Đang ôn";
  return `Hẹn ${new Date(card.due_at).toLocaleDateString("vi-VN")}`;
}

export default function FlashcardPage() {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<QueueMode>("due");
  const [source, setSource] = useState<SourceFilter>("all");
  const [ratedKeys, setRatedKeys] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grammarIdx, setGrammarIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const query = useQuery({
    queryKey: ["srs-queue", source, mode],
    queryFn: () => getSrsQueue({ source, mode, limit: 50 }),
    staleTime: 10_000,
  });
  const reviewMutation = useMutation({
    mutationFn: reviewSrsCardApi,
    onSuccess: (data, variables) => {
      const label = RATINGS.find((item) => item.value === data.rating)?.label ?? "Đã ghi nhận";
      setError(null);
      setMessage(`Đã ghi nhận: ${label} · lần tới ${data.next_interval_days} ngày`);
      setRatedKeys((current) =>
        new Set(current).add(cardKey({ card_type: variables.card_type, card_id: variables.card_id }))
      );
      void queryClient.invalidateQueries({ queryKey: ["srs-queue"] });
    },
    onError: () => {
      setError("Chưa ghi nhận được đánh giá. Thẻ vẫn ở nguyên trong hàng đợi; vui lòng thử lại.");
    },
  });

  useEffect(() => {
    setRatedKeys(new Set());
    setMessage(null);
    setError(null);
  }, [mode, source]);

  const data = query.data;
  const counts = data?.counts;
  const visible = useMemo(
    () => (data?.items ?? []).filter((card) => !ratedKeys.has(cardKey(card))),
    [data, ratedKeys]
  );
  const current = visible[0] ?? null;
  const refreshingError = query.isError && Boolean(data);
  const emptySource = counts?.total === 0;
  const finished = Boolean(current === null && counts && counts.total > 0);

  const startQueue = (nextMode: QueueMode) => {
    setMode(nextMode);
    setRatedKeys(new Set());
    setMessage(null);
    setError(null);
  };

  const rate = (rating: 1 | 2 | 3 | 4) => {
    if (!current || reviewMutation.isPending) return;
    setMessage(null);
    setError(null);
    reviewMutation.mutate({ card_type: current.card_type, card_id: current.card_id, rating });
  };

  const g = GRAMMAR_QUESTIONS[grammarIdx];
  const answered = picked !== null;
  const pickedCorrect = answered && picked === g.answer;

  return (
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Flashcard</h1>
          <p className="mt-1 text-sm text-muted">
            Ôn từ đã lưu và lỗi cần sửa — mỗi ngày một ít.
          </p>
        </div>
        <Link
          href="/mistakes"
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink hover:bg-surface-3"
        >
          <AlertTriangleIcon size={14} /> Mở Sổ lỗi
        </Link>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 border-b border-line" role="tablist" aria-label="Hàng đợi ôn tập">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "due"}
          onClick={() => startQueue("due")}
          className={`px-3.5 py-2.5 text-sm font-bold ${
            mode === "due"
              ? "border-b-2 border-brand text-brand-deep"
              : "text-muted hover:text-ink"
          }`}
        >
          Đến hạn hôm nay
          {counts && (
            <span className="ml-1.5 rounded-full bg-surface-3 px-2 py-0.5 text-[10.5px] font-extrabold">
              {counts.due}
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "all"}
          onClick={() => startQueue("all")}
          className={`px-3.5 py-2.5 text-sm font-bold ${
            mode === "all"
              ? "border-b-2 border-brand text-brand-deep"
              : "text-muted hover:text-ink"
          }`}
        >
          Tất cả thẻ
          {counts && (
            <span className="ml-1.5 rounded-full bg-surface-3 px-2 py-0.5 text-[10.5px] font-extrabold">
              {counts.total}
            </span>
          )}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc nguồn thẻ">
          {SOURCE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={source === option.value}
              onClick={() => setSource(option.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                source === option.value
                  ? "bg-brand text-white"
                  : "border border-line bg-surface text-muted hover:text-ink"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        {counts && (
          <span className="ml-auto text-xs font-semibold text-muted">
            Đang đến hạn: {counts.due} thẻ
          </span>
        )}
      </div>

      {refreshingError && (
        <div className="mb-4 rounded-xl border border-amber/40 bg-amber-soft px-4 py-3 text-xs font-semibold text-amber-deep">
          Không làm mới được hàng đợi. Thẻ đã tải vẫn được giữ nguyên.
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="ml-2 font-extrabold underline"
          >
            Thử lại
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(290px,.9fr)] lg:items-start">
        <Card className="min-h-[430px] p-5 lg:p-6">
          {query.isLoading ? (
            <div aria-busy="true">
              <div className="skeleton h-7 w-40 rounded-full" />
              <div className="mt-4 skeleton h-8 w-2/3" />
              <div className="mt-3 skeleton h-4 w-full" />
              <div className="mt-2 skeleton h-4 w-4/5" />
              <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="skeleton h-16 rounded-xl" />
                ))}
              </div>
            </div>
          ) : query.isError && !data ? (
            <div role="alert" className="flex min-h-[340px] flex-col items-center justify-center text-center">
              <EnglaVoxMascot state="audio_error" size={126} motion="none" />
              <h2 className="mt-2 text-lg font-extrabold text-ink">Chưa tải được hàng đợi ôn tập</h2>
              <p className="mt-1 max-w-md text-sm text-muted">
                Kết nối hoặc máy chủ đang gián đoạn. Lịch ôn và tiến độ của bạn không bị thay đổi.
              </p>
              <button
                type="button"
                onClick={() => void query.refetch()}
                className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
              >
                Thử lại
              </button>
            </div>
          ) : emptySource ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
              <EnglaVoxMascot state="vocab_review" size={130} motion="none" />
              <h2 className="mt-2 text-lg font-extrabold text-ink">
                {source === "mistakes"
                  ? "Chưa có lỗi nào cần ôn"
                  : source === "phrases"
                    ? "Chưa có từ nào để ôn"
                    : "Chưa có thẻ nào để ôn"}
              </h2>
              <p className="mt-1 max-w-md text-sm text-muted">
                {source === "all"
                  ? "Lỗi từ bài chấm và từ bạn lưu sẽ cùng xuất hiện trong hàng đợi này."
                  : "Thử đổi bộ lọc nguồn hoặc quay lại sau khi có thêm dữ liệu."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/practice" className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white">
                  Luyện nói ngay
                </Link>
                <Link href="/vocab" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink">
                  Mở Sổ từ vựng
                </Link>
              </div>
            </div>
          ) : finished ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center text-center">
              <EnglaVoxMascot state="victory" size={130} motion="none" />
              <h2 className="mt-2 text-lg font-extrabold text-ink">Bạn đã ôn xong hôm nay</h2>
              <p className="mt-1 max-w-md text-sm text-muted">
                Các thẻ sẽ quay lại theo lịch FSRS-5. Bạn có thể ôn lại toàn bộ nếu muốn chắc hơn.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startQueue("all")}
                  className="rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-white"
                >
                  Ôn lại tất cả
                </button>
                <button
                  type="button"
                  onClick={() => startQueue("due")}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink"
                >
                  Ôn thẻ đến hạn
                </button>
              </div>
            </div>
          ) : current ? (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${typeChipClass(current)}`}
                >
                  {typeIcon(current)} {cardTypeLabel(current)}
                </span>
                <span className="rounded-full bg-amber-soft px-2.5 py-1 text-[11px] font-extrabold text-amber-deep">
                  {current.is_new ? "Mới · đến hạn hôm nay" : elapsedLabel(current)}
                </span>
                <span className="ml-auto rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-bold text-muted">
                  FSRS-5 · mục tiêu 90%
                </span>
              </div>

              <h2 className="mt-4 break-words text-[26px] font-extrabold leading-tight tracking-[-.01em] text-ink">
                {current.title}
              </h2>
              {current.ipa && (
                <div className="mt-1 font-serif text-[15px] font-bold text-brand-deep">{current.ipa}</div>
              )}
              {current.card_type === "phrase" && current.detail && (
                <p className="mt-3 text-[15px] font-semibold leading-relaxed text-ink">{current.detail}</p>
              )}

              {current.source_question && (
                <div className="mt-4 rounded-xl border border-line bg-surface-2 p-3">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-[.08em] text-muted">
                    Từ câu hỏi
                  </div>
                  <div className="mt-1 text-sm font-semibold text-ink">{current.source_question}</div>
                </div>
              )}

              {current.card_type === "mistake" && (
                <div className="mt-3 rounded-xl border border-line bg-surface-2 p-3">
                  <div className="text-[10.5px] font-extrabold uppercase tracking-[.08em] text-muted">
                    Điều cần nhớ
                  </div>
                  <div className="mt-1 text-sm leading-relaxed text-ink">
                    {current.detail ?? "Xem lại câu gốc và âm/câu cần sửa trong bài chấm."}
                  </div>
                </div>
              )}

              {current.card_type === "mistake" && evidenceChips(current).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {evidenceChips(current).map((chip) => (
                    <span
                      key={chip}
                      className="rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-muted"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {current.card_type === "phrase" ? (
                  <>
                    <button
                      type="button"
                      onClick={() => speak(current.title)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink"
                    >
                      <PlayIcon size={14} /> Nghe phát âm
                    </button>
                    <Link
                      href="/vocab"
                      className="inline-flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink"
                    >
                      Mở trong Sổ từ vựng
                    </Link>
                  </>
                ) : (
                  <>
                    {current.source_job_id && (
                      <Link
                        href={`/practice?part=${partParam(current.source_part)}&q=${encodeURIComponent(
                          current.source_question ?? ""
                        )}&retry=${encodeURIComponent(current.source_job_id)}&fix=${encodeURIComponent(
                          current.card_id
                        )}`}
                        onClick={() =>
                          trackEvent("fix_selected", {
                            result_id: current.source_job_id,
                            fix_id: current.card_id,
                            fix_type: mistakeTypeWire(current),
                            rule_version: "h2-one-fix-v1",
                            entry: "flashcard",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-deep"
                      >
                        <SparklesIcon size={14} /> Luyện lỗi này
                      </Link>
                    )}
                    {current.source_job_id && (
                      <Link
                        href={`/history?view=${encodeURIComponent(current.source_job_id)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink"
                      >
                        <PlayIcon size={14} /> Nghe lần làm gốc
                      </Link>
                    )}
                    <Link
                      href="/mistakes"
                      className="inline-flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-xs font-bold text-ink"
                    >
                      Xem trong Sổ lỗi
                    </Link>
                  </>
                )}
              </div>

              <div className="mt-5 border-t border-line pt-4">
                <div className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">
                  Lần ôn kế tiếp
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {RATINGS.map((item) => {
                    const days = current.next_intervals[item.key];
                    return (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => rate(item.value)}
                        disabled={reviewMutation.isPending}
                        aria-label={`${item.label} · lần tới ${days} ngày`}
                        className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl border border-line bg-surface px-2 py-2.5 text-center hover:border-brand hover:bg-brand-soft disabled:cursor-wait disabled:opacity-60"
                      >
                        <b className="text-[13px] font-extrabold text-ink">{item.label}</b>
                        <small className="text-[10.5px] font-bold text-muted">
                          {days} ngày
                        </small>
                      </button>
                    );
                  })}
                </div>
                <div aria-live="polite" role="status" className="mt-3 min-h-[20px] text-xs font-semibold text-brand-deep">
                  {message}
                </div>
              </div>
            </div>
          ) : null}
        </Card>

        <aside className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-[17px] font-extrabold text-ink">Hôm nay</h2>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5">
              <span className="text-muted">Lỗi cần sửa</span>
              <b className="text-ink tabular">{counts?.due_mistakes ?? 0}</b>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5">
              <span className="text-muted">Từ đã lưu</span>
              <b className="text-ink tabular">{counts?.due_phrases ?? 0}</b>
            </div>
            <div className="flex items-center justify-between border-t border-line pt-3 text-base">
              <span className="font-bold text-ink">Đến hạn</span>
              <span className="font-extrabold text-brand-deep tabular">{counts?.due ?? 0} thẻ</span>
            </div>
          </div>
          <div className="mt-4 rounded-xl border border-line bg-surface-2 p-3 text-[11.5px] leading-relaxed text-muted">
            Thẻ đến hạn được xếp theo lịch. Mỗi lần đánh giá, khoảng cách đến lần ôn kế tiếp được
            tính lại theo lịch sử của chính thẻ này.
          </div>
          <div className="mt-3 rounded-xl border border-line bg-surface-2 p-3 text-[11.5px] leading-relaxed text-muted">
            Lịch 1/3/7 ngày hiện tại đã được chuyển sang FSRS-5; ngày đến hạn cũ được giữ nguyên và
            không tạo thẻ trùng.
          </div>
          <Link
            href="/mistakes"
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink hover:bg-surface-3"
          >
            <AlertTriangleIcon size={15} /> Mở Sổ lỗi
          </Link>
        </aside>
      </div>

      <div className="mt-4 rounded-card border border-line bg-surface px-4 py-3 text-xs leading-relaxed text-muted">
        <span className="mr-1.5 inline-flex align-middle text-brand-deep">
          <SparklesIcon size={14} />
        </span>
        Sổ lỗi giữ danh sách đầy đủ để lọc, đổi trạng thái và mở bài gốc; Flashcard chỉ là phiên ôn
        các thẻ đến hạn hôm nay. Thẻ lỗi và từ đã lưu dùng chung hàng đợi, luôn kèm nguồn và câu hỏi
        gốc để bạn nhớ vì sao mình đang ôn thẻ này.
      </div>

      <section className="mt-6">
        <Card className="p-5 lg:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-3 px-2.5 py-1 text-[11px] font-extrabold text-muted">
              Grammar · Trắc nghiệm
            </span>
            <span className="ml-auto text-[11px] font-semibold text-muted">
              {grammarIdx + 1}/{GRAMMAR_QUESTIONS.length}
            </span>
          </div>
          <div className="mt-4 text-[12.5px] text-muted">{g.prompt}</div>
          <p className="mt-2 text-[16px] font-bold leading-relaxed text-ink">{g.sentence}</p>
          <div className="mt-4 grid gap-2">
            {g.options.map((opt, i) => {
              const correct = i === g.answer;
              const chosen = picked === i;
              const cls = !answered
                ? "border-line bg-surface text-ink hover:bg-surface-3"
                : correct
                  ? "border-brand bg-brand-soft text-brand-deep"
                  : chosen
                    ? "border-danger bg-danger-soft text-danger"
                    : "border-line bg-surface text-muted";
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={chosen}
                  disabled={answered}
                  onClick={() => setPicked(i)}
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-left text-[13px] font-semibold transition-colors ${cls}`}
                >
                  {answered && correct && <CheckIcon size={14} />}
                  {answered && chosen && !correct && <span aria-hidden>×</span>}
                  {opt}
                </button>
              );
            })}
          </div>
          {answered && (
            <div
              className={`mt-4 rounded-xl border-l-[3px] p-3 text-[12px] leading-relaxed ${
                pickedCorrect
                  ? "border-brand bg-brand-soft text-brand-deep"
                  : "border-danger bg-danger-soft text-danger"
              }`}
              role="status"
            >
              <b>{pickedCorrect ? "Chính xác! " : "Chưa đúng. "}</b>
              {g.explanation}
            </div>
          )}
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setGrammarIdx((i) => (i + 1) % GRAMMAR_QUESTIONS.length);
                setPicked(null);
              }}
              className="rounded-xl bg-brand px-4 py-2 text-[12.5px] font-bold text-white"
            >
              Câu tiếp theo
            </button>
            <button
              type="button"
              onClick={() => setPicked(null)}
              disabled={!answered}
              className="text-[12px] font-semibold text-muted hover:text-ink disabled:opacity-40"
            >
              Làm lại câu này
            </button>
          </div>
        </Card>
      </section>
    </div>
  );
}
