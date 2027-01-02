"use client";

import { useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "@/shared/ui/Icons";

const BARS = [8, 15, 22, 11, 19, 27, 13, 21, 30, 14, 20, 26, 12, 18, 24, 15, 22, 16, 28, 19];

function WaveBars({ levels }: { levels?: number[] }) {
  const heights = levels && levels.length ? levels : BARS;
  return (
    <span className="hidden h-8 items-center gap-[2px] overflow-hidden sm:flex" aria-hidden="true">
      {heights.map((height, index) => (
        <i
          key={index}
          className="block w-[3px] shrink-0 rounded-full bg-brand"
          style={{ height, opacity: 0.6 }}
        />
      ))}
    </span>
  );
}

/** Plays a local recording object URL; the clip is uploaded only when the user explicitly sends it. */
export function AudioPlayback({
  src,
  label,
  sub,
  durationSec,
  levels,
}: {
  src: string | null;
  label: string;
  sub?: string;
  durationSec?: number;
  levels?: number[];
}) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    void audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  };

  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-2.5">
      {src && (
        <audio
          ref={audioRef}
          src={src}
          preload="metadata"
          className="hidden"
          onEnded={() => setPlaying(false)}
        />
      )}
      <button
        type="button"
        onClick={toggle}
        disabled={!src}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white disabled:cursor-not-allowed disabled:opacity-50"
        aria-label={playing ? `Tạm dừng ${label}` : `Phát ${label}`}
      >
        {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
      </button>
      <div className="min-w-0 flex-1">
        <b className="block text-[12.5px] font-extrabold text-ink">{label}</b>
        {sub && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{sub}</span>}
      </div>
      <WaveBars levels={levels} />
      <span className="text-[11px] font-bold tabular-nums text-muted">
        {durationSec ? `0:${String(durationSec).padStart(2, "0")}` : "--:--"}
      </span>
    </div>
  );
}

/** Browser speech-synthesis playback for model words/chunks. No server audio is needed. */
export function SpeakStrip({
  text,
  label,
  sub,
  seconds,
}: {
  text: string;
  label: string;
  sub?: string;
  seconds?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const stop = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  };
  const toggle = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    if (playing) {
      stop();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.onend = () => setPlaying(false);
    utterance.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-2.5">
      <button
        type="button"
        onClick={toggle}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white"
        aria-label={playing ? `Dừng ${label}` : `Nghe ${label}`}
      >
        {playing ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
      </button>
      <div className="min-w-0 flex-1">
        <b className="block text-[12.5px] font-extrabold text-ink">{label}</b>
        {sub && <span className="mt-0.5 block text-[11px] leading-snug text-muted">{sub}</span>}
      </div>
      <WaveBars />
      <span className="text-[11px] font-bold tabular-nums text-muted">{seconds ?? "0:01"}</span>
    </div>
  );
}
