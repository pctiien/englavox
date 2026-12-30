"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card, PageTitle } from "@/components/ui";
import { EnglaVoxMascot } from "@/components/EnglaVoxMascot";
import { CheckIcon, PlayIcon } from "@/components/Icons";
import { getIpaForText } from "@/lib/api";
import { loadVocabWithMigration, type VocabEntry } from "@/lib/vocab";
import { isDue, loadFlashcardReviews, markFlashcard } from "@/lib/flashcard";
import { GRAMMAR_QUESTIONS } from "@/lib/grammar";

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  window.speechSynthesis.speak(u);
}

type QueueMode = "due" | "all";

export default function FlashcardPage() {
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<QueueMode>("due");
  const [ipaById, setIpaById] = useState<Record<string, string>>({});
  const requestedIpa = useRef<Set<string>>(new Set());

  const [grammarIdx, setGrammarIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    const { entries: saved } = loadVocabWithMigration();
    const reviews = loadFlashcardReviews();
    setEntries(saved);
    setQueueIds(saved.filter((e) => isDue(reviews[e.id])).map((e) => e.id));
    setIdx(0);
    setMode("due");
    setLoaded(true);
  }, []);

  const current = useMemo(
    () => entries.find((e) => e.id === queueIds[idx]) ?? null,
    [entries, queueIds, idx]
  );

  // Fetch IPA lazily for saved phrases that were stored without a transcription.
  useEffect(() => {
    if (!current || current.ipa || ipaById[current.id] || requestedIpa.current.has(current.id)) return;
    requestedIpa.current.add(current.id);
    let cancelled = false;
    getIpaForText(current.phrase)
      .then((res) => {
        if (!cancelled && res.ipa) setIpaById((prev) => ({ ...prev, [current.id]: res.ipa }));
      })
      .catch(() => {
        /* IPA is optional; the card still works without it. */
      });
    return () => {
      cancelled = true;
    };
  }, [current, ipaById]);

  const startQueue = (nextMode: QueueMode) => {
    const reviews = loadFlashcardReviews();
    setMode(nextMode);
    setQueueIds(
      nextMode === "all" ? entries.map((e) => e.id) : entries.filter((e) => isDue(reviews[e.id])).map((e) => e.id)
    );
    setIdx(0);
  };

  const markCurrent = (known: boolean) => {
    if (!current) return;
    markFlashcard(current.id, known);
    setIdx((i) => i + 1);
  };

  const phrase = current?.phrase ?? "";
  const ipa = current ? current.ipa || ipaById[current.id] || "" : "";
  const finished = loaded && entries.length > 0 && idx >= queueIds.length;
  const empty = loaded && entries.length === 0;

  const g = GRAMMAR_QUESTIONS[grammarIdx];
  const answered = picked !== null;
  const pickedCorrect = answered && picked === g.answer;

  return (
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <PageTitle title="Flashcard" sub="Ôn nhanh từ đã lưu và ngữ pháp trọng tâm — mỗi ngày một ít." />
        <Link href="/vocab" className="rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] font-bold text-ink hover:bg-surface-3">
          Mở Sổ từ vựng
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.12fr_.88fr] lg:items-start">
        {/* ---- Vocabulary flashcards ---- */}
        <Card className="relative overflow-hidden p-5 lg:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-extrabold text-brand-deep">
              Flashcard
            </span>
            {loaded && (
              <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
                {mode === "due" ? "Đến hạn hôm nay" : "Tất cả từ đã lưu"} · {Math.min(idx + 1, queueIds.length) || 0}/
                {queueIds.length}
              </span>
            )}
            <span className="ml-auto rounded-full border border-[#FED7AA] bg-amber-soft px-2.5 py-1 text-[11px] font-extrabold text-amber-deep">
              {entries.length} từ đã lưu
            </span>
          </div>

          {!loaded ? (
            <div className="mt-6 space-y-3">
              <div className="skeleton h-9 w-2/3" />
              <div className="skeleton h-4 w-1/3" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          ) : empty ? (
            <div className="flex flex-col items-center py-8 text-center">
              <EnglaVoxMascot state="vocab_review" size={140} motion="float" />
              <h3 className="mt-2 text-lg font-extrabold text-ink">Chưa có từ nào để ôn</h3>
              <p className="mt-1 max-w-[320px] text-sm text-muted">
                Lưu từ hoặc cụm từ từ kết quả chấm, hoặc thêm mới trong Sổ từ vựng — sau đó quay lại đây để ôn.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/vocab" className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">
                  Mở Sổ từ vựng
                </Link>
                <Link href="/practice" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink">
                  Luyện nói ngay
                </Link>
              </div>
            </div>
          ) : finished ? (
            <div className="flex flex-col items-center py-8 text-center">
              <EnglaVoxMascot state="victory" size={140} motion="pop" />
              <h3 className="mt-2 text-lg font-extrabold text-ink">Bạn đã ôn xong hôm nay</h3>
              <p className="mt-1 max-w-[330px] text-sm text-muted">
                Các từ đã thuộc sẽ quay lại sau 3–7 ngày. Bạn có thể ôn lại toàn bộ nếu muốn chắc hơn.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startQueue("all")}
                  className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Ôn lại tất cả
                </button>
                <button
                  type="button"
                  onClick={() => startQueue("due")}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
                >
                  Ôn từ đến hạn
                </button>
              </div>
            </div>
          ) : current ? (
            <div className="relative mt-4">
              <EnglaVoxMascot
                state="vocab_review"
                size={132}
                motion="float"
                className="pointer-events-none absolute right-0 top-0 hidden md:block"
              />
              <div className="max-w-[72%]">
                <div className="break-words text-[32px] font-extrabold leading-tight tracking-[-.02em] text-ink">
                  {phrase}
                </div>
                <div className="mt-1 font-serif text-[15px] font-bold text-brand-deep">
                  {ipa || (current.ipa ? current.ipa : "Chưa có phiên âm")}
                </div>
                <div className="mt-4 text-[14px] font-bold text-ink">
                  {current.meaning || "Chưa có nghĩa — bổ sung trong Sổ từ vựng."}
                </div>
                {current.question && (
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                    Ngữ cảnh: {current.question}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => speak(phrase)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 py-2 text-[12.5px] font-bold text-ink hover:bg-surface-3"
                  >
                    <PlayIcon size={14} /> Nghe phát âm
                  </button>
                  <Link
                    href="/vocab"
                    className="inline-flex items-center rounded-xl border border-line bg-surface px-3.5 py-2 text-[12.5px] font-bold text-ink hover:bg-surface-3"
                  >
                    Sửa trong Sổ từ vựng
                  </Link>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => markCurrent(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
                >
                  <CheckIcon size={15} /> Đã thuộc
                </button>
                <button
                  type="button"
                  onClick={() => markCurrent(false)}
                  className="rounded-xl border border-[#FED7AA] bg-amber-soft px-4 py-2.5 text-sm font-semibold text-amber-deep"
                >
                  Ôn lại sau
                </button>
                <span className="self-center text-[11.5px] text-muted">
                  “Đã thuộc” hẹn ôn lại sau 3–7 ngày · “Ôn lại sau” hẹn ngày mai.
                </span>
              </div>
            </div>
          ) : null}
        </Card>

        {/* ---- Grammar quiz ---- */}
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
      </div>
    </div>
  );
}
