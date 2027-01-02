"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

type SpeechWindow = Window & {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

/**
 * Minimal browser speech-recognition wrapper for the short shadowing step. Audio is handled by
 * the browser's own Web Speech API; the app only receives the recognized words and never stores
 * an audio file. No speech recognition support or a denied microphone leaves the approved
 * listen/repeat/self-check fallback available.
 */
export function useShadowingRecognition() {
  const [supported, setSupported] = useState(() => {
    if (typeof window === "undefined") return false;
    const speechWindow = window as SpeechWindow;
    return Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition);
  });
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const speechWindow = window as SpeechWindow;
    setSupported(Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition));
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore cleanup errors */
      }
      recognitionRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    const speechWindow = window as SpeechWindow;
    const Ctor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Ctor) {
      setSupported(false);
      return false;
    }
    try {
      recognitionRef.current?.abort();
    } catch {
      /* ignore */
    }
    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.onresult = (event) => {
      let text = "";
      for (let index = 0; index < event.results.length; index += 1) {
        text += `${event.results[index][0]?.transcript ?? ""} `;
      }
      setTranscript(text.trim());
    };
    recognition.onerror = (event) => {
      if (event.error === "aborted") return;
      const message =
        event.error === "not-allowed" || event.error === "service-not-allowed"
          ? "Chưa được phép dùng micro. Bạn có thể nghe mẫu và tự nhại lại."
          : event.error === "no-speech"
            ? "Không nghe được giọng bạn. Thử lại gần micro hơn."
            : "Chưa nhận diện được giọng nói. Bạn có thể tự nhại lại và so sánh.";
      setError(message);
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setTranscript("");
    setError(null);
    setListening(true);
    try {
      recognition.start();
      return true;
    } catch {
      setListening(false);
      setError("Chưa bật được nhận diện giọng nói. Bạn có thể tự nhại lại và so sánh.");
      return false;
    }
  }, []);

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
  }, []);

  return { supported, listening, transcript, error, start, stop };
}
