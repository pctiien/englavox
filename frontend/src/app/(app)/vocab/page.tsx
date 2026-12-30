"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { CloseIcon, PauseIcon, PlayIcon } from "@/components/Icons";
import { PronunciationModal } from "@/components/PronunciationModal";
import { EnglaVoxMascot } from "@/components/EnglaVoxMascot";
import {
  addEntry,
  createNotebook,
  loadEntries,
  loadNotebooks,
  removeEntry,
  removeNotebook,
  type VocabEntry,
  type VocabNotebook,
} from "@/lib/vocab";

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  window.speechSynthesis.speak(u);
}

/** Mic icon used for the per-entry pronunciation action (stock SVG). */
function MicSmall() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0" />
      <path d="M12 18v3" />
      <path d="M8.5 21h7" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="15"
      height="15"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M6 6l1 14h10l1-14" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export default function VocabPage() {
  const [notebooks, setNotebooks] = useState<VocabNotebook[]>([]);
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [newPhrase, setNewPhrase] = useState("");
  const [newMeaning, setNewMeaning] = useState("");
  const [newNotebook, setNewNotebook] = useState("");
  const [showNewNotebook, setShowNewNotebook] = useState(false);
  const [notebookMenuId, setNotebookMenuId] = useState<string | null>(null);
  const [pronWord, setPronWord] = useState<{ word: string; meaning?: string } | null>(null);
  // ---- TTS (play / pause / resume) shared by review + entry buttons ----
  const [speaking, setSpeaking] = useState<{ key: string | null; playing: boolean }>({
    key: null,
    playing: false,
  });
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Stop speech on unmount.
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const toggleSpeak = useCallback((key: string, text: string, rate = 1) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const synth = window.speechSynthesis;
    if (speaking.key === key && utterRef.current) {
      if (speaking.playing) {
        synth.pause();
        setSpeaking((s) => ({ ...s, playing: false }));
      } else {
        synth.resume();
        setSpeaking((s) => ({ ...s, playing: true }));
      }
      return;
    }
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = rate;
    u.onend = () => setSpeaking({ key: null, playing: false });
    u.onerror = () => setSpeaking({ key: null, playing: false });
    utterRef.current = u;
    setSpeaking({ key, playing: true });
    synth.speak(u);
  }, [speaking]);

  const reload = useCallback(() => {
    setNotebooks(loadNotebooks());
    setEntries(loadEntries());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const byNotebook = useMemo(() => {
    const m = new Map<string, VocabEntry[]>();
    for (const n of notebooks) m.set(n.id, []);
    for (const e of entries) {
      const arr = m.get(e.notebookId) ?? [];
      arr.push(e);
      m.set(e.notebookId, arr);
    }
    return m;
  }, [notebooks, entries]);

  // "Ôn tập hôm nay" picks up to 5 entries (latest or un-reviewed; simple: latest 5).
  const reviewItems = useMemo(
    () => [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5),
    [entries]
  );

  const startReview = () => {
    if (!reviewItems.length) return;
    setReviewIdx(0);
    setReviewing(true);
    toggleSpeak("review-0-" + reviewItems[0].id, reviewItems[0].phrase);
  };

  const nextReview = () => {
    if (!reviewItems.length) return;
    const next = (reviewIdx + 1) % reviewItems.length;
    setReviewIdx(next);
    toggleSpeak("review-" + next + "-" + reviewItems[next].id, reviewItems[next].phrase);
  };

  const shuffleReview = () => {
    if (!reviewItems.length) return;
    const next = Math.floor(Math.random() * reviewItems.length);
    setReviewIdx(next);
    toggleSpeak("review-" + next + "-" + reviewItems[next].id, reviewItems[next].phrase);
  };

  const createNewNotebook = () => {
    const name = newNotebook.trim();
    if (!name) return;
    createNotebook(name, false);
    setNewNotebook("");
    setShowNewNotebook(false);
    reload();
  };

  const addManualEntry = () => {
    const phrase = newPhrase.trim();
    const nbId = notebooks[0]?.id;
    if (!phrase || !nbId) return;
    addEntry({
      notebookId: nbId,
      phrase,
      meaning: newMeaning.trim() || undefined,
      source: "manual",
    });
    setNewPhrase("");
    setNewMeaning("");
    setShowAdd(false);
    reload();
  };

  const delEntry = (id: string) => {
    removeEntry(id);
    reload();
  };

  const delNotebook = (id: string) => {
    removeNotebook(id);
    setNotebookMenuId(null);
    reload();
  };

  return (
    <div className="max-w-6xl relative">
      <PageTitle title="Sổ từ vựng" />

      <div className="mb-4 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setShowNewNotebook(true)}
          className="rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] font-bold text-ink hover:bg-surface-3"
        >
          + Sổ từ vựng mới
        </button>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          disabled={!notebooks.length}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-[13px] font-bold text-white disabled:opacity-50"
        >
          + Thêm từ
        </button>
      </div>

      {/* ===== Ôn tập hôm nay ===== */}
      <div className="mb-5 rounded-card border border-line bg-surface p-5">
        {reviewing && reviewItems[reviewIdx] ? (
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => toggleSpeak("review-" + reviewIdx + "-" + reviewItems[reviewIdx].id, reviewItems[reviewIdx].phrase)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-brand/30 bg-brand-soft text-brand-deep"
              aria-label={speaking.key === "review-" + reviewIdx + "-" + reviewItems[reviewIdx].id && speaking.playing ? "Tạm dừng" : "Nghe lại"}
            >
              {speaking.key === "review-" + reviewIdx + "-" + reviewItems[reviewIdx].id && speaking.playing ? (
                <PauseIcon size={15} />
              ) : (
                <PlayIcon size={16} />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <b className="block text-[18px] font-extrabold text-ink">
                {reviewItems[reviewIdx].phrase}
              </b>
              <span className="block text-[13px] text-muted">
                {reviewItems[reviewIdx].meaning ?? "Chưa có nghĩa"}
              </span>
            </div>
            <span className="rounded-full bg-surface-3 px-2.5 py-1 text-[11.5px] font-bold text-muted">
              {reviewIdx + 1}/{reviewItems.length}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={nextReview}
                className="rounded-xl bg-brand px-4 py-2 text-[13px] font-bold text-white"
              >
                Tiếp tục
              </button>
              <button
                type="button"
                onClick={() => setReviewing(false)}
                className="rounded-xl border border-line bg-surface px-4 py-2 text-[13px] font-bold text-ink"
              >
                Dừng
              </button>
            </div>
            <button
              type="button"
              onClick={shuffleReview}
              className="text-[12.5px] font-semibold text-muted hover:text-ink"
            >
              Đổi từ
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <EnglaVoxMascot
              state="vocab_review"
              size={88}
              motion="float"
              className="hidden shrink-0 sm:block"
            />
            <div className="min-w-0 flex-1">
              <h3 className="text-[16px] font-extrabold text-ink">
                Hôm nay ôn {reviewItems.length} từ
              </h3>
              <p className="mt-1 text-[12.5px] text-muted">
                {reviewItems.length
                  ? reviewItems.map((e) => e.phrase).join(" · ")
                  : "Chưa có cụm nào — lưu cụm hay từ phần Câu mẫu trong kết quả chấm."}
              </p>
            </div>
            <button
              type="button"
              onClick={startReview}
              disabled={!reviewItems.length}
              className="rounded-xl bg-brand px-5 py-2.5 text-[14px] font-extrabold text-white disabled:opacity-50"
            >
              Ôn luôn
            </button>
            <button
              type="button"
              onClick={shuffleReview}
              disabled={!reviewItems.length}
              className="rounded-xl px-3 py-2.5 text-[13px] font-bold text-muted hover:text-ink disabled:opacity-50"
            >
              Đổi từ
            </button>
            <Link
              href="/flashcard"
              className="rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px] font-bold text-ink hover:bg-surface-3"
            >
              Flashcard →
            </Link>
          </div>
        )}
      </div>

      {/* ===== Notebooks sections ===== */}
      {notebooks.length === 0 ? (
        <div className="rounded-card border border-line bg-surface p-6 text-center text-[13px] text-muted">
          Chưa có sổ nào — bấm <b>+ Sổ từ vựng mới</b> để tạo sổ, hoặc lưu cụm hay từ phần Câu mẫu
          trong kết quả chấm.
        </div>
      ) : (
        <div className="space-y-6">
          {notebooks.map((nb) => {
            const list = byNotebook.get(nb.id) ?? [];
            return (
              <section key={nb.id}>
                <div className="mb-2 flex items-center gap-2">
                  <h3 className="text-[16px] font-extrabold text-ink">{nb.name}</h3>
                  <span className="text-[12.5px] font-semibold text-muted">{list.length} từ</span>
                  <div className="relative ml-auto">
                    <button
                      type="button"
                      onClick={() => setNotebookMenuId(notebookMenuId === nb.id ? null : nb.id)}
                      className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-ink"
                      aria-label={`Tuỳ chọn sổ ${nb.name}`}
                    >
                      <MenuIcon />
                    </button>
                    {notebookMenuId === nb.id && (
                      <div className="absolute right-0 top-9 z-20 w-[140px] rounded-xl border border-line bg-surface p-1 shadow-card">
                        <button
                          type="button"
                          onClick={() => delNotebook(nb.id)}
                          className="w-full rounded-lg px-2.5 py-2 text-left text-[12.5px] font-semibold text-danger hover:bg-surface-3"
                        >
                          Xoá sổ
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {list.length === 0 ? (
                  <p className="text-[12.5px] text-muted">
                    Sổ còn trống — lưu cụm từ phần Câu mẫu để thêm vào đây.
                  </p>
                ) : (
                  <div className="grid gap-x-6 gap-y-1 md:grid-cols-2">
                    {list
                      .slice()
                      .sort((a, b) => b.createdAt - a.createdAt)
                      .map((e) => (
                        <div
                          key={e.id}
                          className="flex items-center gap-3 border-b border-line py-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => toggleSpeak("entry-" + e.id, e.phrase)}
                            title={speaking.key === "entry-" + e.id && speaking.playing ? "Tạm dừng" : "Nghe phát âm"}
                            aria-label={(speaking.key === "entry-" + e.id && speaking.playing ? "Tạm dừng nghe " : "Nghe ") + e.phrase}
                            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-brand/30 bg-brand-soft text-brand-deep"
                          >
                            {speaking.key === "entry-" + e.id && speaking.playing ? (
                              <PauseIcon size={12} />
                            ) : (
                              <PlayIcon size={13} />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <b className="block truncate text-[13.5px] font-bold text-ink">
                              {e.phrase}
                            </b>
                            <small className="block truncate text-[12px] text-muted">
                              {e.meaning ?? "Chưa có nghĩa"}
                            </small>
                          </div>
                          <button
                            type="button"
                            onClick={() => setPronWord({ word: e.phrase, meaning: e.meaning })}
                            title="Luyện phát âm"
                            aria-label={`Luyện phát âm ${e.phrase}`}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-brand-deep hover:bg-surface-3"
                          >
                            <MicSmall />
                          </button>
                          <button
                            type="button"
                            onClick={() => delEntry(e.id)}
                            title="Xoá cụm"
                            aria-label={`Xoá ${e.phrase}`}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-danger"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* ===== modal: tạo sổ mới ===== */}
      {showNewNotebook && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewNotebook(false);
          }}
        >
          <div className="w-full max-w-[380px] rounded-card border border-line bg-surface p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <b className="text-[15px] font-extrabold text-ink">Sổ từ vựng mới</b>
              <button
                type="button"
                onClick={() => setShowNewNotebook(false)}
                className="grid h-7 w-7 place-items-center rounded-full border border-line text-muted"
                aria-label="Đóng"
              >
                <CloseIcon size={14} />
              </button>
            </div>
            <input
              value={newNotebook}
              onChange={(e) => setNewNotebook(e.target.value)}
              placeholder="Tên sổ (vd: School & work)"
              onKeyDown={(e) => {
                if (e.key === "Enter") createNewNotebook();
              }}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[13.5px]"
              autoFocus
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewNotebook(false)}
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] font-bold text-ink"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={createNewNotebook}
                disabled={!newNotebook.trim()}
                className="rounded-xl bg-brand px-4 py-2 text-[13px] font-bold text-white disabled:opacity-50"
              >
                Tạo sổ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== modal: thêm từ ===== */}
      {showAdd && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAdd(false);
          }}
        >
          <div className="w-full max-w-[420px] rounded-card border border-line bg-surface p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <b className="text-[15px] font-extrabold text-ink">Thêm từ vào sổ</b>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="grid h-7 w-7 place-items-center rounded-full border border-line text-muted"
                aria-label="Đóng"
              >
                <CloseIcon size={14} />
              </button>
            </div>
            <div className="space-y-2.5">
              <input
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                placeholder="Cụm/từ tiếng Anh (vd: take my mind off)"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[13.5px]"
                autoFocus
              />
              <input
                value={newMeaning}
                onChange={(e) => setNewMeaning(e.target.value)}
                placeholder="Nghĩa tiếng Việt"
                className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-[13.5px]"
              />
              <p className="text-[11.5px] text-muted">
                Từ sẽ được thêm vào sổ đầu tiên:{" "}
                <b className="text-ink">{notebooks[0]?.name}</b>
              </p>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xl border border-line bg-surface px-3.5 py-2 text-[13px] font-bold text-ink"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={addManualEntry}
                disabled={!newPhrase.trim()}
                className="rounded-xl bg-brand px-4 py-2 text-[13px] font-bold text-white disabled:opacity-50"
              >
                Thêm từ
              </button>
            </div>
          </div>
        </div>
      )}

      {pronWord && (
        <PronunciationModal
          word={pronWord.word}
          ipa=""
          issue={pronWord.meaning}
          onClose={() => setPronWord(null)}
        />
      )}
    </div>
  );
}
