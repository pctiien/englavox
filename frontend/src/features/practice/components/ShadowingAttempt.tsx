"use client";

import { useEffect, useRef, useState } from "react";
import {
  getPhrasePronunciationCheck,
  startPhrasePronunciationCheck,
  type PhrasePronunciationCheckResult,
} from "@/features/speaking/api";
import { CheckIcon, MicIcon } from "@/shared/ui/Icons";
import { useAudioRecorder } from "../lib/useAudioRecorder";
import { AudioPlayback, SpeakStrip } from "./AudioPlayback";

function LearnerIpa({ words }: { words: NonNullable<PhrasePronunciationCheckResult["result"]>["words"] }) {
  return (
    <>
      {words.map((word, wordIndex) => (
        <span key={`${word.expected}-${wordIndex}`}>
          {wordIndex > 0 ? " " : ""}
          {word.matched && word.phonemes.length > 0 ? (
            word.phonemes.map((phoneme, phonemeIndex) => (
              <span
                key={`${phoneme.phone}-${phonemeIndex}`}
                className={phoneme.ok ? "text-brand-deep" : "text-danger"}
              >
                {phoneme.ipa}
              </span>
            ))
          ) : (
            <span className="text-danger">{word.heard_ipa ?? word.expected_ipa}</span>
          )}
        </span>
      ))}
    </>
  );
}

export function ShadowingAttempt({
  text,
  mode,
  modelIpa,
  onPassed,
}: {
  text: string;
  mode: "short" | "long";
  modelIpa?: string | null;
  onPassed: () => void;
}) {
  const recorder = useAudioRecorder();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<PhrasePronunciationCheckResult["result"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  useEffect(() => {
    return () => clearTimer();
  }, []);

  useEffect(() => {
    clearTimer();
    recorder.reset();
    setChecking(false);
    setResult(null);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, mode]);

  const poll = (checkId: string, attempt = 0) => {
    clearTimer();
    timerRef.current = setTimeout(async () => {
      try {
        const check = await getPhrasePronunciationCheck(checkId);
        if (check.status === "COMPLETED" && check.result) {
          setResult(check.result);
          setChecking(false);
          return;
        }
        if (check.status === "FAILED") {
          setError(check.error || "Chưa chấm được bản nhại. Thử lại nhé.");
          setChecking(false);
          return;
        }
        if (attempt < 70) poll(checkId, attempt + 1);
        else {
          setError("Chưa có kết quả từ máy chấm. Thử lại sau ít giây.");
          setChecking(false);
        }
      } catch {
        setError("Không tải được kết quả chấm. Kiểm tra kết nối rồi thử lại.");
        setChecking(false);
      }
    }, 600);
  };

  const send = async () => {
    if (!recorder.audioBlob || checking) return;
    setError(null);
    setResult(null);
    setChecking(true);
    try {
      const submitted = await startPhrasePronunciationCheck(text, recorder.audioBlob, "phrase.webm");
      poll(submitted.check_id);
    } catch {
      setError("Chưa gửi được bản nhại. Thử lại nhé.");
      setChecking(false);
    }
  };

  const retake = () => {
    clearTimer();
    setChecking(false);
    setResult(null);
    setError(null);
    void recorder.start();
  };

  const score = result?.word_match_score ?? 0;
  const passed = Boolean(result) && score >= 80;
  const message = recorder.error || error;

  return (
    <div className="drill-shadow">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10.5px] font-bold text-muted">
          {mode === "short" ? "Cụm mẫu · 2–3 giây" : "Câu trả lời mẫu · 10–15 giây"}
        </span>
        {mode === "long" && <span className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10.5px] font-bold text-muted">Không so sánh IPA</span>}
      </div>
      {mode === "short" ? (
        <div className="model">{text}</div>
      ) : (
        <div className="mt-2 text-[17px] font-extrabold leading-relaxed tracking-[-.01em] text-ink">
          “{text}”
        </div>
      )}
      {modelIpa && (
        <div className="mt-1 font-serif text-[13px] font-bold text-brand-deep">{modelIpa}</div>
      )}
      <div className="hint">
        {mode === "short"
          ? "Nghe rồi nhại lại. Điểm khớp từ dùng lời nhận diện; IPA lệch được tô đỏ."
          : "Nghe hết đoạn mẫu rồi nhại lại. Mục tiêu là đạt tối thiểu 80% số từ; bạn vẫn có thể tiếp tục nếu chưa đạt."}
      </div>
      <div className="mt-3">
        <SpeakStrip
          text={text}
          label="Nghe mẫu"
          sub={mode === "short" ? "Cụm mẫu ngắn" : "Đoạn mẫu dài 10–15 giây"}
          seconds={mode === "short" ? "0:03" : "0:12"}
        />
      </div>

      <div className="mt-3 rounded-[15px] border border-line bg-surface p-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (recorder.recording ? recorder.stop() : void recorder.start())}
            disabled={checking}
            className="mic-circle"
            aria-label={recorder.recording ? "Dừng ghi âm bản nhại" : "Bắt đầu ghi âm bản nhại"}
          >
            {checking ? (
              <span className="block h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            ) : (
              <MicIcon size={22} />
            )}
          </button>
          <div className="min-w-0 flex-1">
            <b className="block text-[13px] font-extrabold text-ink">
              {checking
                ? "Đang chấm bản nhại…"
                : recorder.recording
                  ? "Đang ghi âm — bấm để dừng"
                  : recorder.status === "stopped"
                    ? "Bản nhại của bạn"
                    : "Ghi âm nhại lại"}
            </b>
            <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">
              {recorder.recording
                ? "Dừng lại để nghe lại trước khi gửi chấm."
                : recorder.status === "stopped"
                  ? "Nghe lại, rồi gửi chấm hoặc thu lại."
                  : "Bấm micro rồi nhại theo mẫu."}
            </span>
          </div>
        </div>

        {recorder.recording && (
          <div className="mt-3 flex h-14 items-center gap-[3px]" aria-label="Sóng âm đang ghi" role="img">
            {recorder.levels.map((height, index) => (
              <i
                key={index}
                className="block w-1 shrink-0 rounded-full bg-brand"
                style={{ height, opacity: 0.8 }}
              />
            ))}
          </div>
        )}

        {recorder.status === "stopped" && !checking && (
          <>
            <div className="mt-3">
              <AudioPlayback
                src={recorder.audioUrl}
                label="Nghe lại bản nhại"
                sub="Bản thu của bạn"
                durationSec={recorder.durationSec}
                levels={recorder.levels}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => void send()} className="btn btn-primary" disabled={!recorder.audioBlob}>
                Gửi để chấm
              </button>
              <button type="button" onClick={retake} className="btn btn-outline">
                Thu lại
              </button>
            </div>
          </>
        )}

        {checking && (
          <div className="mt-3 text-[11.5px] font-semibold text-muted" role="status">
            Đang phân tích phoneme cụm ngắn — vui lòng chờ.
          </div>
        )}
      </div>

      {result && !checking && (
        <div className="mt-3 rounded-xl border border-line bg-surface p-3.5">
          {mode === "short" && (
            <>
              <div className="grid gap-2 text-[12.5px]">
                <div className="flex items-start gap-2">
                  <span className="w-[86px] shrink-0 pt-0.5 text-[10px] font-extrabold uppercase tracking-[.06em] text-muted">
                    Câu mẫu
                  </span>
                  <span className="font-extrabold text-ink">{text}</span>
                  {modelIpa && <span className="font-serif font-bold text-brand-deep">{modelIpa}</span>}
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-[86px] shrink-0 pt-0.5 text-[10px] font-extrabold uppercase tracking-[.06em] text-muted">
                    Bạn nói
                  </span>
                  <span className="font-extrabold text-ink">{result.transcript || "—"}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="w-[86px] shrink-0 pt-0.5 text-[10px] font-extrabold uppercase tracking-[.06em] text-muted">
                    IPA bạn nói
                  </span>
                  <span className="font-serif text-[13px] font-bold text-brand-deep">
                    <LearnerIpa words={result.words} />
                  </span>
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-muted">Đỏ = âm lệch so với mẫu.</div>
            </>
          )}
          {mode === "long" && (
            <>
              <div className="text-[10px] font-extrabold uppercase tracking-[.06em] text-muted">
                Bạn nói (nhận diện)
              </div>
              <p className="mt-1 text-[13px] font-semibold leading-relaxed text-ink">
                {result.transcript || "—"}
              </p>
              {result.words.some((word) => !word.matched) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] font-semibold text-muted">Từ chưa khớp:</span>
                  {result.words
                    .filter((word) => !word.matched)
                    .slice(0, 8)
                    .map((word, index) => (
                      <span
                        key={`${word.expected}-${index}`}
                        className="rounded-md bg-danger-soft px-1.5 py-0.5 text-[11px] font-bold text-danger"
                      >
                        {word.heard ?? word.expected}
                      </span>
                    ))}
                </div>
              )}
            </>
          )}

          <div
            className={`mt-3 flex items-center gap-2.5 rounded-xl border px-3 py-2.5 ${
              passed ? "border-brand/40 bg-brand-soft" : "border-amber/50 bg-amber-soft"
            }`}
          >
            <div className="min-w-0">
              <b className="block text-[12.5px] font-extrabold text-ink">Điểm khớp từ</b>
              <span className="mt-0.5 block text-[10.5px] leading-snug text-muted">
                {result.matched_words}/{result.total_words} từ · dựa trên lời nhận diện
              </span>
            </div>
            <strong
              className={`ml-auto text-[21px] font-extrabold leading-none ${
                passed ? "text-brand-deep" : "text-amber-deep"
              }`}
            >
              {score}%
            </strong>
          </div>

          {passed ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={onPassed} className="btn btn-primary">
                {mode === "short" ? "Dùng bản này" : "Hoàn thành bước 3"}
              </button>
              <button type="button" onClick={retake} className="btn btn-outline">
                Thu lại
              </button>
            </div>
          ) : (
            <div className="mt-3">
              <div className="text-[12px] font-semibold text-amber-deep" role="status">
                Chưa đạt ngưỡng 80%. Bạn có thể thu lại để cải thiện, hoặc{" "}
                {mode === "short" ? "tiếp tục bước 3" : "hoàn thành bước 3"}.
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={retake} className="btn btn-primary">
                  Thu lại
                </button>
                <button type="button" onClick={onPassed} className="btn btn-outline">
                  {mode === "short" ? "Tiếp tục bước 3" : "Hoàn thành bước 3"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {message && (
        <div className="drill-feedback warn mt-3" role="alert">
          <b>Chưa chấm được bản nhại</b>
          <p>{message}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={retake} className="btn btn-outline btn-sm">
              Thử lại
            </button>
          </div>
        </div>
      )}
      {passed && message && (
        <div className="mt-2 text-[11px] text-muted">
          <CheckIcon size={13} className="mr-1 inline" /> Có thể thu lại nếu muốn rõ hơn.
        </div>
      )}
    </div>
  );
}
