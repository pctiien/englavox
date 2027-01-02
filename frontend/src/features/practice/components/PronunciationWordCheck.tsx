"use client";

import { useEffect, useRef, useState } from "react";
import { getPronunciationCheck, startPronunciationCheck, type PronunciationCheckResult } from "@/features/speaking/api";
import { CheckIcon, MicIcon } from "@/shared/ui/Icons";

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  window.speechSynthesis.speak(utterance);
}

type Status = "idle" | "recording" | "uploading" | "polling" | "done" | "error";

export function PronunciationWordCheck({
  word,
  ipa,
  issue,
}: {
  word: string;
  ipa?: string | null;
  issue?: string | null;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const [result, setResult] = useState<PronunciationCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      clearTimer();
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore cleanup errors */
      }
      stopStream();
    };
  }, []);

  useEffect(() => {
    clearTimer();
    setStatus("idle");
    setResult(null);
    setError(null);
  }, [word]);

  const poll = (checkId: string, attempt = 0) => {
    clearTimer();
    timerRef.current = setTimeout(async () => {
      try {
        const check = await getPronunciationCheck(checkId);
        if (check.status === "COMPLETED" && check.result) {
          setResult(check);
          setStatus("done");
          return;
        }
        if (check.status === "FAILED") {
          setError(check.error || "Chưa chấm được bản ghi. Thử lại nhé.");
          setStatus("error");
          return;
        }
        if (attempt < 45) poll(checkId, attempt + 1);
        else {
          setError("Chưa có kết quả từ máy chấm. Thử lại sau ít giây.");
          setStatus("error");
        }
      } catch {
        setError("Không tải được kết quả chấm. Kiểm tra kết nối rồi thử lại.");
        setStatus("error");
      }
    }, 500);
  };

  const start = async () => {
    setError(null);
    setResult(null);
    if (status === "recording") {
      try {
        recorderRef.current?.stop();
      } catch {
        setError("Chưa dừng được bản ghi. Thử lại nhé.");
        setStatus("error");
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const preferred = ["audio/webm", "audio/mp4", "audio/ogg"].find((type) =>
        typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)
      );
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = async () => {
        stopStream();
        setStatus("uploading");
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        try {
          const submitted = await startPronunciationCheck(word, blob, "word.webm");
          setStatus("polling");
          poll(submitted.check_id);
        } catch {
          setError("Chưa gửi được bản ghi. Thử lại nhé.");
          setStatus("error");
        }
      };
      recorder.start();
      setStatus("recording");
    } catch {
      stopStream();
      setError("Không thể truy cập micro. Hãy cấp quyền micro và thử lại.");
      setStatus("error");
    }
  };

  const busy = status === "uploading" || status === "polling";
  const phonemes = result?.result?.phonemes ?? [];
  const score = result?.result?.score;

  return (
    <div>
      <div className="drill-mic-row">
        <button
          type="button"
          onClick={() => void start()}
          disabled={busy}
          aria-label={status === "recording" ? "Dừng ghi âm từ" : `Đọc từ ${word}`}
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
            {status === "recording"
              ? "Đang ghi âm — bấm để dừng"
              : status === "uploading" || status === "polling"
                ? "Đang chấm phoneme…"
                : status === "done"
                  ? `Kết quả: ${score != null ? Math.round(score) : "—"}/100`
                  : `Nhấn để đọc từ “${word}”`}
          </b>
          <span>
            {status === "done"
              ? "Bạn có thể đọc lại để nghe rõ hơn. Không dùng lượt chấm bài."
              : "Check Pronunciation chấm phoneme ngay; không dùng lượt chấm bài."}
          </span>
        </div>
        <button
          type="button"
          onClick={() => speak(word)}
          className="btn btn-primary"
          style={{ marginLeft: "auto" }}
        >
          Nghe mẫu
        </button>
      </div>
      {ipa && (
        <div className="drill-sub" style={{ marginTop: 8 }}>
          Từ cần đọc: <b>{word}</b> · <span className="srs-ipa">{ipa}</span>
        </div>
      )}
      {issue && (
        <div className="note" style={{ marginTop: 10 }}>
          {issue}
        </div>
      )}
      {busy && (
        <div className="drill-sub" role="status" style={{ marginTop: 10 }}>
          Đang phân tích bản ghi — vui lòng chờ.
        </div>
      )}
      {error && (
        <div className="drill-feedback warn" role="alert" style={{ marginTop: 12 }}>
          <b>Chưa chấm được từ này</b>
          <p>{error}</p>
          <div style={{ marginTop: 10 }}>
            <button type="button" onClick={() => void start()} className="btn btn-outline btn-sm">
              Thử lại
            </button>
          </div>
        </div>
      )}
      {status === "done" && phonemes.length > 0 && (
        <div className="drill-phoneme" aria-label="Kết quả theo âm">
          {phonemes.map((phoneme, index) => (
            <span key={`${phoneme.phone}-${index}`} className={`ph ${phoneme.ok ? "ok" : "warn"}`}>
              {phoneme.ipa} · {Math.round(phoneme.score)}
              {phoneme.ok && <CheckIcon size={11} className="ml-1 inline" />}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
