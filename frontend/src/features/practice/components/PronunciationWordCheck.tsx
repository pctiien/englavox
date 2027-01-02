"use client";

import { useEffect, useRef, useState } from "react";
import {
  getPronunciationCheck,
  startPronunciationCheck,
  type PronunciationCheckResult,
} from "@/features/speaking/api";
import { CheckIcon, MicIcon } from "@/shared/ui/Icons";
import { useAudioRecorder } from "../lib/useAudioRecorder";
import { AudioPlayback, SpeakStrip } from "./AudioPlayback";

export function PronunciationWordCheck({
  word,
  ipa,
  issue,
  onChecked,
}: {
  word: string;
  ipa?: string | null;
  issue?: string | null;
  onChecked?: (result: PronunciationCheckResult) => void;
}) {
  const recorder = useAudioRecorder();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<PronunciationCheckResult | null>(null);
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
  }, [word]);

  const poll = (checkId: string, attempt = 0) => {
    clearTimer();
    timerRef.current = setTimeout(async () => {
      try {
        const check = await getPronunciationCheck(checkId);
        if (check.status === "COMPLETED" && check.result) {
          setResult(check);
          setChecking(false);
          onChecked?.(check);
          return;
        }
        if (check.status === "FAILED") {
          setError(check.error || "Chưa chấm được bản ghi. Thử lại nhé.");
          setChecking(false);
          return;
        }
        if (attempt < 50) poll(checkId, attempt + 1);
        else {
          setError("Chưa có kết quả từ máy chấm. Thử lại sau ít giây.");
          setChecking(false);
        }
      } catch {
        setError("Không tải được kết quả chấm. Kiểm tra kết nối rồi thử lại.");
        setChecking(false);
      }
    }, 500);
  };

  const send = async () => {
    if (!recorder.audioBlob || checking) return;
    setError(null);
    setResult(null);
    setChecking(true);
    try {
      const submitted = await startPronunciationCheck(word, recorder.audioBlob, "word.webm");
      poll(submitted.check_id);
    } catch {
      setError("Chưa gửi được bản ghi. Thử lại nhé.");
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

  const resultScore = result?.result?.score;
  const phonemes = result?.result?.phonemes ?? [];
  const message = recorder.error || error;
  const busy = checking;

  return (
    <div>
      <SpeakStrip text={word} label="Nghe mẫu" sub={`${word}${ipa ? ` · ${ipa}` : ""}`} seconds="0:01" />

      <div className="drill-mic-row" style={{ marginTop: 12 }}>
        <button
          type="button"
          onClick={() => (recorder.recording ? recorder.stop() : void recorder.start())}
          disabled={busy}
          aria-label={recorder.recording ? "Dừng ghi âm từ" : `Bắt đầu đọc từ ${word}`}
          className="mic-circle"
        >
          {busy ? (
            <span className="block h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <MicIcon size={22} />
          )}
        </button>
        <div className="drill-mic-copy">
          <b>
            {busy
              ? "Đang chấm phoneme…"
              : recorder.recording
                ? "Đang ghi âm — bấm để dừng"
                : recorder.status === "stopped"
                  ? "Bản ghi của bạn"
                  : result
                    ? `Kết quả: ${resultScore != null ? Math.round(resultScore) : "—"}/100`
                    : `Nhấn để đọc từ “${word}”`}
          </b>
          <span>
            {busy
              ? "Kiểm tra phoneme; không dùng lượt chấm bài."
              : recorder.recording
                ? "Bấm dừng rồi nghe lại trước khi quyết định gửi chấm."
                : recorder.status === "stopped"
                  ? "Nghe lại bản vừa thu, rồi gửi chấm hoặc thu lại."
                  : "Check Pronunciation chấm phoneme ngay; không dùng lượt chấm bài."}
          </span>
        </div>
      </div>

      {recorder.recording && (
        <div
          className="mt-3 flex h-14 items-center gap-[3px]"
          aria-label="Sóng âm đang ghi"
          role="img"
        >
          {recorder.levels.map((height, index) => (
            <i
              key={index}
              className="block w-1 shrink-0 rounded-full bg-brand"
              style={{ height, opacity: 0.8 }}
            />
          ))}
        </div>
      )}

      {recorder.status === "stopped" && !busy && (
        <>
          <div style={{ marginTop: 11 }}>
            <AudioPlayback
              src={recorder.audioUrl}
              label="Nghe lại bản vừa thu"
              sub="Chưa gửi cho máy chấm"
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

      {result && !busy && result.result && (
        <div className="note" style={{ marginTop: 12 }} role="status">
          <CheckIcon size={15} />
          <div>
            Kết quả từ: <b>{resultScore != null ? Math.round(resultScore) : "—"}/100</b>. Bạn có thể
            đọc lại để nghe rõ hơn.
          </div>
        </div>
      )}
      {phonemes.length > 0 && (
        <div className="drill-phoneme" aria-label="Kết quả theo âm">
          {phonemes.map((phoneme, index) => (
            <span key={`${phoneme.phone}-${index}`} className={`ph ${phoneme.ok ? "ok" : "warn"}`}>
              {phoneme.ipa} · {Math.round(phoneme.score)}
              {phoneme.ok && <CheckIcon size={11} className="ml-1 inline" />}
            </span>
          ))}
        </div>
      )}

      {issue && (
        <div className="note" style={{ marginTop: 10 }}>
          {issue}
        </div>
      )}

      {message && (
        <div className="drill-feedback warn" role="alert" style={{ marginTop: 12 }}>
          <b>Chưa chấm được từ này</b>
          <p>{message}</p>
          <div style={{ marginTop: 10 }}>
            <button type="button" onClick={retake} className="btn btn-outline btn-sm">
              Thử lại
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
