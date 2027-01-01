"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Card } from "@/shared/ui/ui";
import { EnglaVoxMascot } from "@/shared/ui/EnglaVoxMascot";
import { CheckIcon, FlameIcon, PlayIcon } from "@/shared/ui/Icons";
import { getIpaForText } from "@/features/speaking/api";
import { loadVocabWithMigration, type VocabEntry, type VocabNotebook } from "@/features/vocabulary/lib/vocab";
import {
  getFlashcardProgress,
  isDue,
  loadExcludedNotebooks,
  loadFlashcardReviews,
  markFlashcard,
  saveExcludedNotebooks,
  type FlashcardProgress,
} from "@/features/flashcard/lib/flashcard";
import { GRAMMAR_QUESTIONS } from "@/features/flashcard/lib/grammar";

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
  const [notebooks, setNotebooks] = useState<VocabNotebook[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  const [mode, setMode] = useState<QueueMode>("due");
  const [ipaById, setIpaById] = useState<Record<string, string>>({});
  const requestedIpa = useRef<Set<string>>(new Set());
  const [progress, setProgress] = useState<FlashcardProgress | null>(null);

  const [grammarIdx, setGrammarIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    const { notebooks: savedNotebooks, entries: savedEntries } = loadVocabWithMigration();
    setNotebooks(savedNotebooks);
    setEntries(savedEntries);
    setExcluded(new Set(loadExcludedNotebooks()));
    setProgress(getFlashcardProgress());
    setLoaded(true);
  }, []);

  const notebookCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      map.set(entry.notebookId, (map.get(entry.notebookId) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const availableNotebooks = useMemo(
    () => notebooks.filter((n) => (notebookCounts.get(n.id) ?? 0) > 0),
    [notebooks, notebookCounts]
  );
  const selectedNotebooks = useMemo(
    () => availableNotebooks.filter((n) => !excluded.has(n.id)),
    [availableNotebooks, excluded]
  );
  const selectedIds = useMemo(() => new Set(selectedNotebooks.map((n) => n.id)), [selectedNotebooks]);
  const selectedEntries = useMemo(
    () => entries.filter((e) => selectedIds.has(e.notebookId)),
    [entries, selectedIds]
  );
  const selectedWords = selectedEntries.length;
  const notebookNames = useMemo(() => new Map(notebooks.map((n) => [n.id, n.name])), [notebooks]);

  // Rebuild the due queue whenever the notebook selection changes; marking a
  // card does not change this dependency, so the queue does not jump mid-card.
  useEffect(() => {
    if (!loaded) return;
    const reviews = loadFlashcardReviews();
    setMode("due");
    setIdx(0);
    setQueueIds(selectedEntries.filter((e) => isDue(reviews[e.id])).map((e) => e.id));
  }, [loaded, selectedEntries]);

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

  const toggleNotebook = (id: string) => {
    const next = new Set(excluded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExcluded(next);
    saveExcludedNotebooks(Array.from(next));
  };

  const selectAllNotebooks = () => {
    setExcluded(new Set());
    saveExcludedNotebooks([]);
  };

  const clearAllNotebooks = () => {
    const next = new Set(availableNotebooks.map((n) => n.id));
    setExcluded(next);
    saveExcludedNotebooks(Array.from(next));
  };

  const startQueue = (nextMode: QueueMode) => {
    const reviews = loadFlashcardReviews();
    setMode(nextMode);
    setQueueIds(
      nextMode === "all"
        ? selectedEntries.map((e) => e.id)
        : selectedEntries.filter((e) => isDue(reviews[e.id])).map((e) => e.id)
    );
    setIdx(0);
  };

  const markCurrent = (known: boolean) => {
    if (!current) return;
    markFlashcard(current.id, known);
    setProgress(getFlashcardProgress());
    setIdx((i) => i + 1);
  };

  const phrase = current?.phrase ?? "";
  const ipa = current ? current.ipa || ipaById[current.id] || "" : "";
  const empty = loaded && entries.length === 0;
  const noSelection = loaded && entries.length > 0 && selectedNotebooks.length === 0;
  const finished = loaded && selectedEntries.length > 0 && idx >= queueIds.length;
  const allSelected =
    availableNotebooks.length > 0 && selectedNotebooks.length === availableNotebooks.length;
  const summary =
    availableNotebooks.length === 0
      ? "Chưa có sổ nào có từ"
      : selectedNotebooks.length === 0
        ? "Chưa chọn sổ nào"
        : `Đang luyện ${selectedNotebooks.length}/${availableNotebooks.length} sổ · ${selectedWords} từ`;

  const progressDays = progress?.days ?? [];
  const dayMax = Math.max(1, ...progressDays.map((d) => d.count));

  const g = GRAMMAR_QUESTIONS[grammarIdx];
  const answered = picked !== null;
  const pickedCorrect = answered && picked === g.answer;

  return (
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">Flashcard</h1>
          <p className="mt-1 text-sm text-muted">Ôn nhanh từ đã lưu và ngữ pháp trọng tâm — mỗi ngày một ít.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden text-right text-[10.5px] leading-tight text-muted sm:block">
            <b className="block font-bold text-[#334155]">Thêm từ mới tại Sổ từ vựng</b>
            Không thêm từ trực tiếp ở Flashcard
          </span>
          <Link
            href="/vocab"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-[13px] font-bold text-white shadow-[0_10px_20px_-12px_rgba(5,150,105,.65)]"
          >
            <span aria-hidden>＋</span> Thêm từ mới
          </Link>
        </div>
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-[1.07fr_.93fr] lg:items-stretch">
        {/* ---- Notebook selector ---- */}
        <Card className="flex h-full flex-col p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[.1em] text-muted">Bộ thẻ đang luyện</div>
              <h2 className="mt-1 text-[18px] font-extrabold tracking-tight text-ink">Chọn sổ từ vựng</h2>
            </div>
            <div className="shrink-0 text-right">
              <span className="block whitespace-nowrap text-[12px] font-extrabold text-brand-deep">{summary}</span>
              {availableNotebooks.length > 0 && (
                <button
                  type="button"
                  onClick={() => (allSelected ? clearAllNotebooks() : selectAllNotebooks())}
                  className="mt-0.5 text-[11.5px] font-bold text-brand-deep underline underline-offset-2"
                >
                  {allSelected ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                </button>
              )}
            </div>
          </div>

          {notebooks.length === 0 ? (
            <p className="mt-4 text-[12px] leading-relaxed text-muted">
              Chưa có sổ từ vựng nào. Hãy thêm sổ và từ mới trong trang Sổ từ vựng để bắt đầu ôn Flashcard.
            </p>
          ) : (
            <div className="mt-3.5 grid max-h-[188px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {notebooks.map((nb) => {
                const count = notebookCounts.get(nb.id) ?? 0;
                const on = count > 0 && !excluded.has(nb.id);
                return (
                  <button
                    key={nb.id}
                    type="button"
                    disabled={count === 0}
                    aria-pressed={on}
                    onClick={() => toggleNotebook(nb.id)}
                    className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[12px] font-bold transition-colors ${
                      on
                        ? "border-brand bg-brand-soft text-brand-deep"
                        : "border-line bg-surface text-[#334155] hover:bg-surface-3"
                    } ${count === 0 ? "cursor-not-allowed opacity-45" : ""}`}
                  >
                    <span
                      className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-[6px] border ${
                        on ? "border-brand bg-brand text-white" : "border-[#CBD5E1] bg-white text-transparent"
                      }`}
                      aria-hidden
                    >
                      <CheckIcon size={11} />
                    </span>
                    <span className="min-w-0 truncate">{nb.name}</span>
                    <span className={`ml-auto flex-none text-[10.5px] font-semibold ${on ? "text-brand-deep" : "text-muted"}`}>
                      {count} từ
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-auto flex flex-wrap justify-between gap-x-3 gap-y-1 pt-3 text-[10.5px] text-muted">
            <span>
              <b className="font-bold text-[#475569]">Chọn một hoặc nhiều sổ.</b> Bộ thẻ và số từ cập nhật ngay.
            </span>
            <span>Lựa chọn được ghi nhớ cho lần sau.</span>
          </div>
        </Card>

        {/* ---- Daily progress tracker ---- */}
        <Card className="flex h-full flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[.1em] text-muted">Tiến độ</div>
              <h2 className="mt-1 text-[18px] font-extrabold tracking-tight text-ink">Flashcard</h2>
            </div>
            <span className="rounded-full border border-line bg-surface-3 px-2.5 py-0.5 text-[10.5px] font-extrabold text-muted">
              Tất cả sổ
            </span>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="min-w-0 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <div className="text-[9.5px] font-extrabold uppercase tracking-[.08em] text-muted">Hôm nay</div>
              <b className="mt-1 flex items-baseline gap-1 text-[23px] font-extrabold leading-none tracking-tight text-ink tabular">
                {progress?.today ?? 0} <small className="text-[10.5px] font-semibold text-muted">từ</small>
              </b>
            </div>
            <div className="min-w-0 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <div className="text-[9.5px] font-extrabold uppercase tracking-[.08em] text-muted">7 ngày qua</div>
              <b className="mt-1 flex items-baseline gap-1 text-[23px] font-extrabold leading-none tracking-tight text-ink tabular">
                {progress?.last7 ?? 0} <small className="text-[10.5px] font-semibold text-muted">từ</small>
              </b>
            </div>
            <div className="min-w-0 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <div className="text-[9.5px] font-extrabold uppercase tracking-[.08em] text-muted">Chuỗi ngày</div>
              <b className="mt-1 flex items-baseline gap-1 text-[23px] font-extrabold leading-none tracking-tight text-ink tabular">
                <FlameIcon size={18} className="self-center text-amber" /> {progress?.streak ?? 0}{" "}
                <small className="text-[10.5px] font-semibold text-muted">ngày</small>
              </b>
            </div>
          </div>

          <div className="mt-3.5 grid h-[126px] grid-cols-7 items-end gap-2 border-b border-line px-0.5">
            {progressDays.map((day) => (
              <div key={day.key} className="flex h-full min-w-0 flex-col items-center justify-end gap-1">
                <span className="h-[13px] text-[10px] font-extrabold text-[#475569] tabular">
                  {day.count > 0 ? day.count : ""}
                </span>
                {day.count > 0 ? (
                  <span
                    className={`w-8 max-w-full rounded-b-[4px] rounded-t-[8px] ${
                      day.isToday
                        ? "bg-gradient-to-b from-brand to-brand-deep shadow-[0_6px_14px_-8px_rgba(5,150,105,.7)]"
                        : "bg-gradient-to-b from-[#A7F3D0] to-mint"
                    }`}
                    style={{ height: `${Math.max(8, Math.round((day.count / dayMax) * 80))}px` }}
                  />
                ) : (
                  <span className="h-1 w-8 max-w-full rounded-[3px] bg-surface-3" />
                )}
                <span className={`mt-1 text-[10.5px] font-bold ${day.isToday ? "text-brand-deep" : "text-muted"}`}>
                  {day.label}
                </span>
              </div>
            ))}
            {progressDays.length === 0 &&
              Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex h-full items-end justify-center">
                  <span className="h-1 w-8 rounded-[3px] bg-surface-3" />
                </div>
              ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-muted">
            <span>Số từ khác nhau đã ôn mỗi ngày · tính cả “Đã thuộc” và “Ôn lại sau”.</span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <i className="block h-[9px] w-[9px] rounded-[3px] bg-gradient-to-b from-brand to-brand-deep" />
              Hôm nay
            </span>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr] lg:items-start">
        {/* ---- Vocabulary flashcards ---- */}
        <Card className="relative overflow-hidden p-5 lg:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-extrabold text-brand-deep">
              Flashcard
            </span>
            <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
              {selectedNotebooks.length} sổ · {selectedWords} từ
            </span>
            {loaded && selectedEntries.length > 0 && (
              <span className="rounded-full border border-[#FED7AA] bg-amber-soft px-2.5 py-1 text-[11px] font-extrabold text-amber-deep">
                {mode === "due" ? "Đến hạn hôm nay" : "Tất cả từ đã lưu"} · {Math.min(idx + 1, queueIds.length) || 0}/
                {queueIds.length}
              </span>
            )}
          </div>

          {!loaded ? (
            <div className="mt-6 space-y-3">
              <div className="skeleton h-9 w-2/3" />
              <div className="skeleton h-4 w-1/3" />
              <div className="skeleton h-4 w-1/2" />
            </div>
          ) : empty ? (
            <div className="flex flex-col items-center py-8 text-center">
              <EnglaVoxMascot state="vocab_review" size={140} motion="none" />
              <h3 className="mt-2 text-lg font-extrabold text-ink">Chưa có từ nào để ôn</h3>
              <p className="mt-1 max-w-[320px] text-sm text-muted">
                Lưu từ hoặc cụm từ từ kết quả chấm, hoặc thêm mới trong Sổ từ vựng — sau đó quay lại đây để ôn.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/vocab" className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white">
                  ＋ Thêm từ mới
                </Link>
                <Link href="/practice" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink">
                  Luyện nói ngay
                </Link>
              </div>
            </div>
          ) : noSelection ? (
            <div className="flex flex-col items-center py-8 text-center">
              <EnglaVoxMascot state="vocab_review" size={140} motion="none" />
              <h3 className="mt-2 text-lg font-extrabold text-ink">Chọn ít nhất một sổ để bắt đầu</h3>
              <p className="mt-1 max-w-[320px] text-sm text-muted">
                Flashcard chỉ lấy từ trong các sổ được chọn. Bật một sổ ở trên, hoặc chọn tất cả.
              </p>
              <button
                type="button"
                onClick={selectAllNotebooks}
                className="mt-4 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
              >
                Chọn tất cả sổ
              </button>
            </div>
          ) : finished ? (
            <div className="flex flex-col items-center py-8 text-center">
              <EnglaVoxMascot state="victory" size={140} motion="none" />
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
                motion="none"
                className="pointer-events-none absolute right-0 top-0 hidden md:block"
              />
              <div className="max-w-[72%]">
                <div className="break-words text-[32px] font-extrabold leading-tight tracking-[-.02em] text-ink">
                  {phrase}
                </div>
                <div className="mt-1 font-serif text-[15px] font-bold text-brand-deep">{ipa || "Chưa có phiên âm"}</div>
                <div className="mt-4 text-[14px] font-bold text-ink">
                  {current.meaning || "Chưa có nghĩa — bổ sung trong Sổ từ vựng."}
                </div>
                {current.question && (
                  <p className="mt-2 text-[12.5px] leading-relaxed text-muted">Ngữ cảnh: {current.question}</p>
                )}
                <div className="mt-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-muted">
                    Từ sổ: {notebookNames.get(current.notebookId) ?? "Chưa rõ"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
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
                    Mở trong Sổ từ vựng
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
