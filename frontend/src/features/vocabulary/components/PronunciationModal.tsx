"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckIcon,
  CloseIcon,
  MicIcon,
  PlayIcon,
} from "@/shared/ui/Icons";
import { ApiError } from "@/shared/api/client";
import {
  getIpaForText,
  getPronunciationCheck,
  startPronunciationCheck,
  type PhonemeScore,
  type PronunciationCheckResult,
} from "@/features/speaking/api";
import { EnglaVoxMascot } from "@/shared/ui/EnglaVoxMascot";

interface PronunciationModalProps {
  word: string;
  ipa: string;
  score?: number;
  issue?: string;
  onClose: () => void;
}

function speakWord(text: string, rate = 1) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-US";
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

function formatTime(seconds: number) {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const SCORE_COLOR = (s: number) =>
  s >= 75 ? "#10B981" : s >= 50 ? "#C2410C" : "#F43F5E";
const SCORE_LABEL = (s: number) => (s >= 75 ? "Tốt" : s >= 50 ? "Khá" : "Cần luyện");
const PHONEME_COLOR = (s: number) => (s >= 75 ? "#10B981" : s >= 50 ? "#C2410C" : "#F43F5E");
const isGoodPhoneme = (s: number) => s >= 75;

/** IPA font size adapts to the phoneme count so long phrases stay readable. */
function ipaSizeClass(n: number) {
  if (n <= 6) return "text-[30px]";
  if (n <= 14) return "text-[22px]";
  if (n <= 30) return "text-[16px]";
  return "text-[13px]";
}

/**
 * Make a phrase IPA readable by separating its words. The worker keeps the
 * word-boundary spaces from g2p_en; when an old cached result has no spaces
 * (e.g. "/aɪfaɪndɪtrɪliɪntrʌstɪŋ/"), split the body into roughly equal pieces
 * matching the source phrase's word count so it never renders as one blob.
 */
function formatPhraseIpa(ipa: string, phrase: string): string {
  const text = (ipa || "").trim();
  if (!text) return text;
  const body = text.replace(/^\/+|\/+$/g, "");
  if (/\s/.test(body)) return text;
  const words = (phrase || "").trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return text;
  const chars = [...body];
  if (chars.length < words.length * 2) return text;
  // Split proportionally to each source word's length (min 2 symbols per word).
  const totalLetters = words.reduce((sum, w) => sum + w.length, 0) || 1;
  const weights = words.map((w) => Math.max(2, Math.round((w.length / totalLetters) * chars.length)));
  const total = weights.reduce((a, b) => a + b, 0);
  const diff = chars.length - total;
  weights[weights.length - 1] += diff;
  const parts: string[] = [];
  let cursor = 0;
  for (const w of weights) {
    const size = Math.max(1, w);
    parts.push(chars.slice(cursor, cursor + size).join(""));
    cursor += size;
  }
  const rest = chars.slice(cursor).join("");
  if (rest) parts[parts.length - 1] += rest;
  return "/" + parts.filter(Boolean).join(" ") + "/";
}

/**
 * Modal for practising the pronunciation of a single flagged word/phrase:
 * shows the word once in the green box (with IPA inside), lets the user hear
 * the model answer, record themselves (with a live waveform + timer), play
 * back their own recording and see a phoneme-level score.
 */
export function PronunciationModal({ word, ipa, score, issue, onClose }: PronunciationModalProps) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchedIpa, setFetchedIpa] = useState<string>("");
  const [ipaLoading, setIpaLoading] = useState(false);
  const ipaText = formatPhraseIpa((ipa || fetchedIpa).trim(), word);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [recordingBlob, setRecordingBlob] = useState<Blob | null>(null);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<PronunciationCheckResult["result"] | null>(null);
  const [checkError, setCheckError] = useState<string | null>(null);

  // During-recording timer + live waveform levels.
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);
  const replayAudioRef = useRef<HTMLAudioElement | null>(null);
  const [replaying, setReplaying] = useState(false);

  const cleanupRecording = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (audioCtxRef.current) void audioCtxRef.current.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
  }, []);

  const stop = useCallback(() => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording(false);
    cleanupRecording();
  }, [cleanupRecording]);

  const clearPoll = useCallback(() => {
    if (pollRef.current) clearTimeout(pollRef.current);
    pollRef.current = null;
  }, []);

  // If the caller has no IPA (e.g. a phrase from the vocabulary notebook),
  // fetch it from the worker g2p endpoint.
  useEffect(() => {
    let cancelled = false;
    setFetchedIpa("");
    setIpaLoading(false);
    if (ipa && ipa.trim()) return;
    setIpaLoading(true);
    getIpaForText(word)
      .then((res) => {
        if (!cancelled && res?.ipa) setFetchedIpa(res.ipa);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIpaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [word, ipa]);

  useEffect(() => () => {
    clearPoll();
    stop();
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    replayAudioRef.current?.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pollCheck = useCallback(
    async (checkId: string, attempt = 0) => {
      try {
        const res = await getPronunciationCheck(checkId);
        if (res.status === "COMPLETED" && res.result) {
          setResult(res.result);
          setChecking(false);
          return;
        }
        if (res.status === "FAILED") {
          setCheckError("Không chấm được phát âm — bản ghi không hợp lệ, vui lòng thử lại.");
          setChecking(false);
          return;
        }
      } catch {
        /* transient */
      }
      if (attempt < 40) {
        pollRef.current = setTimeout(() => void pollCheck(checkId, attempt + 1), 500);
      } else {
        setCheckError("Hết thời gian chấm phát âm.");
        setChecking(false);
      }
    },
    []
  );

  const start = useCallback(async () => {
    setError(null);
    setCheckError(null);
    setResult(null);
    setLevels([]);
    setElapsed(0);
    clearPoll();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        streamRef.current?.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setRecording(false);
        cleanupRecording();
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || "audio/webm" });
        setRecordingBlob(blob);
        setRecordingUrl((old) => {
          if (old) URL.revokeObjectURL(old);
          return URL.createObjectURL(blob);
        });
        void submitCheck(blob);
      };
      rec.start();
      setRecording(true);
      startTimeRef.current = Date.now();
      timerRef.current = setInterval(() => {
        setElapsed((Date.now() - startTimeRef.current) / 1000);
      }, 200);

      // Live waveform via WebAudio analyser.
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);
        analyserRef.current = analyser;
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) sum += data[i];
          const avg = sum / data.length / 255;
          setLevels((prev) => [...prev.slice(-63), Math.max(0.05, Math.min(1, avg * 2.2))]);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        /* analyser is optional */
      }
    } catch {
      setError("Không thể truy cập micro. Vui lòng cấp quyền micro và thử lại.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearPoll, word, pollCheck]);

  const submitCheck = useCallback(
    async (blob: Blob) => {
      setChecking(true);
      try {
        const res = await startPronunciationCheck(word, blob);
        void pollCheck(res.check_id);
      } catch (e) {
        setChecking(false);
        setCheckError(
          e instanceof ApiError ? e.message : "Không thể gửi bản ghi để chấm phát âm."
        );
      }
    },
    [word, pollCheck]
  );

  const replayOwnRecording = () => {
    if (!recordingUrl) return;
    if (!replayAudioRef.current) {
      const el = new Audio();
      el.onended = () => setReplaying(false);
      replayAudioRef.current = el;
    }
    const el = replayAudioRef.current;
    if (!el.paused) {
      el.pause();
      el.currentTime = 0;
      setReplaying(false);
      return;
    }
    el.src = recordingUrl;
    setReplaying(true);
    void el.play().catch(() => setReplaying(false));
  };

  const statusScore = result?.score ?? score;
  const phonemeCount = result?.phonemes?.length ?? 0;

  return (
    <div
      className="fixed inset-0 z-40 bg-[rgba(15,23,42,.45)] grid place-items-center px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto rounded-card bg-surface p-6 shadow-card animate-fadeInUp">
        {/* Close only — the word is shown once inside the green box below. */}
        <div className="mb-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full border border-line grid place-items-center text-muted hover:text-ink"
            aria-label="Đóng"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="mb-3 flex items-center gap-2.5 rounded-xl border border-[#A7F3D0] bg-gradient-to-r from-brand-soft to-surface px-3 py-2">
          <EnglaVoxMascot state="coaching" size={64} motion="float" />
          <div>
            <b className="block text-[12.5px] font-extrabold text-ink">Coaching phát âm</b>
            <span className="text-[11.5px] text-muted">Nghe mẫu, nhấn đúng trọng âm rồi thử lại.</span>
          </div>
        </div>

        {statusScore != null && !result && (
          <div className="text-sm text-muted mb-3">
            Điểm phát âm:{" "}
            <b style={{ color: SCORE_COLOR(statusScore) }}>{statusScore.toFixed(0)}</b>
          </div>
        )}

        {/* Word + IPA inside the green box (word appears only once). */}
        <div className="mb-2 rounded-xl bg-brand-soft p-4 text-center">
          <div className="break-words text-[21px] font-extrabold leading-tight text-brand-deep">
            {word}
          </div>
          {ipaText && (
            <div className="mt-1.5 break-words font-serif text-[13px] font-bold leading-snug text-brand-deep/85">
              {ipaText}
            </div>
          )}
          {!ipaText && ipaLoading && (
            <div className="mt-1.5 text-[12px] text-brand-deep/60">Đang lấy phiên âm…</div>
          )}
        </div>

        {/* Definition: a quiet muted line under the box (no yellow box). */}
        {issue && <p className="mb-3 px-1 text-center text-[13px] leading-relaxed text-muted">{issue}</p>}

        <button
          type="button"
          onClick={() => speakWord(word, 1)}
          className="mb-2 w-full rounded-xl bg-brand-soft px-3 py-2.5 text-sm font-bold text-brand-deep inline-flex items-center justify-center gap-1.5"
        >
          <PlayIcon size={14} /> Nghe mẫu
        </button>

        <button
          type="button"
          onClick={recording ? stop : start}
          disabled={checking}
          className={`w-full rounded-xl py-3 font-semibold text-sm inline-flex items-center justify-center gap-2 text-white disabled:opacity-60 ${
            recording ? "bg-danger" : "bg-brand"
          }`}
        >
          <MicIcon size={18} />{" "}
          {recording ? "Dừng ghi âm" : checking ? "Đang chấm phát âm…" : "Ghi âm luyện phát âm"}
        </button>

        {error && <div className="mt-3 text-sm text-danger text-center">{error}</div>}

        {/* Recording panel: pulsing dot + timer + live waveform. */}
        {recording && (
          <div className="mt-3 rounded-xl border border-line p-3">
            <div className="mb-2 flex items-center gap-2 text-xs text-muted">
              <span className="inline-block h-2 w-2 rounded-full bg-danger animate-pulse" />
              Đang ghi âm…
              <span className="ml-auto font-bold tabular-nums text-ink">
                {formatTime(elapsed)}
              </span>
            </div>
            <div className="flex h-9 items-center gap-[2px]" aria-hidden>
              {(levels.length ? levels : new Array(64).fill(0.05)).map((v, i) => (
                <i
                  key={i}
                  className="block w-[3px] rounded-sm bg-brand"
                  style={{ height: `${Math.max(4, v * 34)}px` }}
                />
              ))}
            </div>
          </div>
        )}

        {checking && (
          <div className="mt-3 rounded-xl bg-brand-soft p-3 text-center text-sm font-semibold text-brand-deep">
            <span className="inline-flex items-center gap-2">
              <span className="wavebar text-brand" aria-hidden>
                <i /><i /><i /><i /><i />
              </span>
              Đang nghe lại để tìm lỗi phát âm…
            </span>
          </div>
        )}

        {checkError && <div className="mt-3 text-sm text-danger text-center">{checkError}</div>}

        {result && (
          <div className="mt-4 rounded-2xl border border-line p-4">
            <div className="flex items-center justify-center gap-3 mb-3">
              <div
                className="w-14 h-14 rounded-full grid place-items-center font-extrabold text-[22px] text-white"
                style={{ background: SCORE_COLOR(result.score) }}
              >
                {Math.round(result.score)}
              </div>
              <b style={{ color: SCORE_COLOR(result.score) }}>{SCORE_LABEL(result.score)}</b>
            </div>
            {result.phonemes?.length ? (
              <div
                className={`mb-3 flex flex-wrap items-baseline justify-center gap-x-0.5 leading-tight ${ipaSizeClass(phonemeCount)}`}
                aria-label="Phát âm từng âm"
              >
                <span className="mr-0.5 font-light text-muted/70" style={{ fontSize: "0.6em" }}>/</span>
                {result.phonemes.map((ph: PhonemeScore, i) => (
                  <span
                    key={i}
                    title={`Điểm: ${Math.round(ph.score)}`}
                    className="font-serif font-bold leading-none"
                    style={{ color: PHONEME_COLOR(ph.score) }}
                  >
                    {ph.ipa}
                  </span>
                ))}
                <span className="ml-0.5 font-light text-muted/70" style={{ fontSize: "0.6em" }}>/</span>
              </div>
            ) : null}
            {result.phonemes?.filter((p) => !isGoodPhoneme(p.score)).length ? (
              <div className="text-sm text-center mb-1">
                <span className="text-muted">Cần chú ý: </span>
                {result.phonemes
                  .filter((p) => !isGoodPhoneme(p.score))
                  .map((p) => p.ipa)
                  .join(" ")}
              </div>
            ) : (
              <div className="text-sm text-brand-deep text-center mb-1">
                <CheckIcon size={14} className="inline" /> Phát âm đạt
              </div>
            )}
            {/* Replay own recording; the single "Nghe mẫu" button lives above the green box. */}
            {recordingUrl && (
              <div className="mt-2 flex justify-center">
                <button
                  type="button"
                  onClick={replayOwnRecording}
                  className="inline-flex items-center gap-1.5 rounded-[10px] border border-brand/30 bg-brand-soft px-3 py-1.5 text-[12.5px] font-bold text-brand-deep"
                >
                  <PlayIcon size={13} /> {replaying ? "Dừng phát" : "Nghe lại bản ghi"}
                </button>
              </div>
            )}
            <p className="mt-1 text-xs text-muted text-center">
              Nghe lại bản ghi của bạn và so sánh với phát âm mẫu.
            </p>
          </div>
        )}

        <p className="text-xs text-muted text-center mt-4">
          Nghe mẫu, nhấn ghi âm để lặp lại từ này và so sánh với phát âm chuẩn.
        </p>
      </div>
    </div>
  );
}
