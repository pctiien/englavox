"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckIcon, MicIcon, MicOffIcon } from "@/shared/ui/Icons";

type RecorderState = "idle" | "recording" | "preview" | "uploading";

interface RecorderProps {
  maxSeconds: number;
  minSeconds?: number;
  handsFree?: boolean;
  onComplete: (blob: Blob, filename: string) => void;
  onReset?: () => void;
  disabled?: boolean;
  /** Notifies the parent when the recorder moves between idle/recording/preview/uploading. */
  onStateChange?: (state: RecorderState) => void;
  /** Extra signal for mic permission errors (the local error message still renders here). */
  onAudioError?: (message: string | null) => void;
}

const IDLE_BARS = 64;

/** Static bar heights used when the recorder is idle (waveform must stay still). */
function staticHeights(count: number): number[] {
  return Array.from({ length: count }, (_, i) =>
    6 + Math.round(10 * Math.abs(Math.sin(i * 0.45)))
  );
}

export function Recorder({
  maxSeconds,
  minSeconds = 3,
  handsFree = false,
  onComplete,
  onReset,
  disabled = false,
  onStateChange,
  onAudioError,
}: RecorderProps) {
  const [state, setState] = useState<RecorderState>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autoStopRef = useRef<boolean>(false);

  const cleanup = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  useEffect(() => {
    onStateChange?.(state);
  }, [state, onStateChange]);

  const startRecording = useCallback(async () => {
    setError(null);
    onAudioError?.(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const rec = new MediaRecorder(stream);
      mediaRecorderRef.current = rec;
      chunksRef.current = [];

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const type = rec.mimeType || "audio/webm";
        const b = new Blob(chunksRef.current, { type });
        setBlob(b);
        if (autoStopRef.current) {
          autoStopRef.current = false;
          setState("uploading");
          onComplete(b, "answer.webm");
        } else {
          const url = URL.createObjectURL(b);
          setPreviewUrl((old) => {
            if (old) URL.revokeObjectURL(old);
            return url;
          });
          setState("preview");
        }
        cleanup();
      };
      rec.start();
      startedAtRef.current = Date.now();
      setElapsed(0);
      setState("recording");

      const tick = () => {
        const e = (Date.now() - startedAtRef.current) / 1000;
        setElapsed(e);
        if (analyserRef.current) {
          const data = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(data);
          const avg = data.reduce((s, v) => s + v, 0) / data.length;
          setLevel(avg / 255);
        }
        if (e >= maxSeconds) {
          autoStopRef.current = handsFree;
          mediaRecorderRef.current?.stop();
          return;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      autoStopRef.current = false;
      rafRef.current = requestAnimationFrame(tick);
      timerRef.current = setInterval(() => {
        setElapsed((Date.now() - startedAtRef.current) / 1000);
      }, 250);
    } catch {
      const message = "Không thể truy cập micro. Vui lòng cấp quyền micro và thử lại.";
      setError(message);
      onAudioError?.(message);
      cleanup();
    }
  }, [maxSeconds, onComplete, cleanup, handsFree, onAudioError]);

  const stopRecording = useCallback(() => {
    autoStopRef.current = false;
    mediaRecorderRef.current?.stop();
  }, []);

  const submit = useCallback(() => {
    if (!blob) return;
    setState("uploading");
    onComplete(blob, "answer.webm");
  }, [blob, onComplete]);

  const reset = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setBlob(null);
    setElapsed(0);
    setLevel(0);
    setState("idle");
    onAudioError?.(null);
    onReset?.();
  }, [previewUrl, onReset, onAudioError]);

  const remaining = Math.max(0, maxSeconds - elapsed);
  const mm = Math.floor(elapsed / 60);
  const ss = Math.floor(elapsed % 60)
    .toString()
    .padStart(2, "0");

  // ---- Waveform bar heights ----
  // Idle / preview / uploading: fixed heights (no animation).
  // Recording: live heights driven by the mic level.
  const recording = state === "recording";
  const heights = recording
    ? Array.from({ length: IDLE_BARS }, (_, i) =>
        6 + Math.round(28 * Math.min(1, level * 2.2) * (0.35 + Math.abs(Math.sin(i * 0.55))))
      )
    : staticHeights(IDLE_BARS);

  const micActive = state === "idle" || state === "recording";

  return (
    <div className="rounded-card border border-line bg-surface p-5 lg:p-7 shadow-soft">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5">
        {/* Single green mic button — toggles recording */}
        {micActive && (
          <button
            type="button"
            onClick={recording ? stopRecording : startRecording}
            disabled={disabled && !recording}
            className={`relative w-[72px] h-[72px] lg:w-[84px] lg:h-[84px] rounded-full text-white grid place-items-center shrink-0 mx-auto sm:mx-0 transition-transform hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 ${
              recording ? "bg-danger" : "bg-brand shadow-[0_10px_24px_rgba(16,185,129,.35)]"
            }`}
            aria-label={recording ? "Dừng ghi âm" : "Bắt đầu ghi âm"}
          >
            {recording && (
              <span className="absolute inset-0 rounded-full border-2 border-danger opacity-60 animate-pulseRing" />
            )}
            <MicIcon size={32} />
          </button>
        )}

        {!micActive && (
          <div
            className={`w-[72px] h-[72px] lg:w-[84px] lg:h-[84px] rounded-full grid place-items-center shrink-0 mx-auto sm:mx-0 ${
              state === "uploading" ? "bg-brand text-white" : "bg-brand-soft text-brand"
            }`}
          >
            {state === "uploading" ? <MicIcon size={32} /> : <CheckIcon size={32} />}
          </div>
        )}

        <div className="flex-1 min-w-0">
          {recording ? (
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex-1 min-w-0 h-14 flex items-center gap-[3px] overflow-hidden" aria-hidden>
                {heights.map((h, i) => (
                  <i
                    key={i}
                    className="w-1 rounded-sm bg-brand"
                    style={{ height: `${h}px`, transition: "height 90ms linear" }}
                  />
                ))}
              </div>
              <div className="text-2xl lg:text-3xl font-extrabold tabular shrink-0">
                {mm}:{ss}
                <span className="text-sm text-muted font-semibold"> / {maxSeconds}s</span>
              </div>
            </div>
          ) : state === "preview" ? (
            <div>
              <div className="font-bold text-base lg:text-lg">Nghe lại trước khi gửi</div>
              {previewUrl && (
                <audio controls src={previewUrl} className="mt-2.5 w-full max-w-[420px]" />
              )}
              <div className="text-sm text-muted mt-1.5">
                {elapsed.toFixed(0)}s · tối thiểu {minSeconds}s
              </div>
            </div>
          ) : state === "uploading" ? (
            <div>
              <div className="font-bold text-base">Đang tải lên và chuẩn bị chấm…</div>
              <div className="h-2 rounded-full bg-brand-soft overflow-hidden mt-2.5">
                <div className="h-full w-1/2 bg-brand animate-pulse" />
              </div>
            </div>
          ) : (
            <div>
              <div className="font-bold text-base lg:text-lg">
                Nhấn micro để ghi âm
              </div>
              <div className="text-sm text-muted mt-1">
                Tối đa {maxSeconds}s · tối thiểu {minSeconds}s
              </div>
              <div className="hidden sm:flex items-center gap-[3px] h-9 mt-2.5" aria-hidden>
                {heights.map((h, i) => (
                  <i key={i} className="w-1 rounded-sm bg-muted/40" style={{ height: `${h}px` }} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 text-sm text-danger">
          <MicOffIcon size={16} /> {error}
        </div>
      )}

      {state === "preview" && (
        <div className="flex gap-3 mt-5">
          <button
            type="button"
            onClick={reset}
            className="flex-1 sm:flex-none rounded-xl border border-line px-5 py-2.5 text-sm font-semibold"
          >
            Ghi lại
          </button>
          <button
            type="button"
            onClick={submit}
            className="flex-1 sm:flex-none rounded-xl bg-brand text-white px-5 py-2.5 text-sm font-semibold"
          >
            Gửi bài
          </button>
        </div>
      )}

      {recording && (
        <div className="text-sm text-muted mt-3">
          Còn lại ~{Math.ceil(remaining)}s · {handsFree ? "tự gửi khi hết giờ" : "bấm micro để dừng và nghe lại"}
        </div>
      )}
    </div>
  );
}
