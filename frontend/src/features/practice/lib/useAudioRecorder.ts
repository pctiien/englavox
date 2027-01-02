"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AudioRecorderStatus = "idle" | "recording" | "stopped" | "error";

const WAVE_BARS = 22;

function idleWave() {
  return Array.from({ length: WAVE_BARS }, () => 5);
}

function mediaErrorMessage(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      return "Chưa được phép dùng micro. Hãy cấp quyền micro rồi thử lại.";
    }
    if (error.name === "NotFoundError") {
      return "Không tìm thấy micro trên thiết bị này.";
    }
  }
  return "Không thể truy cập micro. Hãy kiểm tra thiết bị và thử lại.";
}

/**
 * Records a short local audio clip, produces a live level history for the waveform bars,
 * and keeps a local object URL so the learner can review the clip before sending it.
 * Nothing is uploaded by this hook.
 */
export function useAudioRecorder() {
  const [status, setStatus] = useState<AudioRecorderStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [levels, setLevels] = useState<number[]>(idleWave);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const urlRef = useRef<string | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
  }, []);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const stopAnalyser = useCallback(() => {
    stopTimer();
    analyserRef.current = null;
    const context = audioContextRef.current;
    audioContextRef.current = null;
    if (context) void context.close().catch(() => undefined);
  }, [stopTimer]);

  const clearAudio = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setAudioUrl(null);
    setAudioBlob(null);
    setDurationSec(0);
    setLevels(idleWave());
  }, []);

  const reset = useCallback(() => {
    stopAnalyser();
    stopStream();
    try {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
    } catch {
      /* ignore cleanup errors */
    }
    recorderRef.current = null;
    clearAudio();
    setError(null);
    setStatus("idle");
  }, [clearAudio, stopAnalyser, stopStream]);

  useEffect(() => {
    return () => {
      stopAnalyser();
      stopStream();
      try {
        recorderRef.current?.stop();
      } catch {
        /* ignore cleanup errors */
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [stopAnalyser, stopStream]);

  const sampleWaveform = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;
    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    const bucket = Math.max(1, Math.floor(data.length / WAVE_BARS));
    const next: number[] = [];
    for (let index = 0; index < WAVE_BARS; index += 1) {
      let sum = 0;
      for (let offset = 0; offset < bucket; offset += 1) {
        const value = (data[index * bucket + offset] - 128) / 128;
        sum += value * value;
      }
      const rms = Math.sqrt(sum / bucket);
      next.push(Math.max(5, Math.min(46, Math.round(rms * 120))));
    }
    setLevels(next);
  }, []);

  const start = useCallback(async () => {
    reset();
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Thiết bị chưa hỗ trợ ghi âm. Hãy dùng trình duyệt hiện đại hơn.");
      setStatus("error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const preferred = ["audio/webm", "audio/mp4", "audio/ogg"].find((type) =>
        typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(type)
      );
      const recorder = preferred
        ? new MediaRecorder(stream, { mimeType: preferred })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const seconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (urlRef.current) URL.revokeObjectURL(urlRef.current);
        const url = URL.createObjectURL(blob);
        urlRef.current = url;
        setAudioBlob(blob);
        setAudioUrl(url);
        setDurationSec(seconds);
        setStatus("stopped");
        stopAnalyser();
        stopStream();
        recorderRef.current = null;
      };
      startedAtRef.current = Date.now();

      const AudioContextCtor =
        typeof window !== "undefined"
          ? window.AudioContext ??
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (AudioContextCtor) {
        const context = new AudioContextCtor();
        const analyser = context.createAnalyser();
        analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        audioContextRef.current = context;
        analyserRef.current = analyser;
        setLevels(idleWave());
        timerRef.current = setInterval(sampleWaveform, 90);
      }

      recorder.start();
      setStatus("recording");
    } catch (cause) {
      stopAnalyser();
      stopStream();
      setError(mediaErrorMessage(cause));
      setStatus("error");
    }
  }, [reset, sampleWaveform, stopAnalyser, stopStream]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      try {
        recorder.stop();
      } catch {
        setError("Chưa dừng được bản ghi. Thử lại nhé.");
        setStatus("error");
      }
    }
  }, []);

  return {
    status,
    error,
    audioBlob,
    audioUrl,
    durationSec,
    levels,
    recording: status === "recording",
    start,
    stop,
    reset,
  };
}
