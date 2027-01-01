"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, PageTitle, Skeleton } from "@/shared/ui/ui";
import { EnglaVoxMascot } from "@/shared/ui/EnglaVoxMascot";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";
import { RoleplayCallRoom } from "@/features/roleplay/components/RoleplayCallRoom";
import { HeadphonesIcon } from "@/shared/ui/Icons";
import { ApiError } from "@/shared/api/client";
import { getRoleplayReply, getRoleplayScenarios } from "@/features/roleplay/api";
import { useAuth } from "@/features/auth";
import { useLocalCamera } from "@/features/roleplay/lib/useLocalCamera";
import { useHistoryLayer } from "@/shared/hooks/useHistoryLayer";
import {
  beginRoleplayPersist,
  endRoleplayPersist,
  queueRoleplayMessages,
  type RoleplayPersistState,
} from "@/features/learner/roleplayPersist";
import {
  DEFAULT_ROLEPLAY_SPEECH_RATE,
  ROLEPLAY_HISTORY_LIMIT,
  ROLEPLAY_VOICE_GRACE_MS,
  ROLEPLAY_VOICE_MAX_EMPTY_ENDS,
  type RoleplayMessage,
  type RoleplayScenario,
} from "@/features/roleplay/lib/roleplay";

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

type Phase = "pick" | "active" | "ended";

/** Join finalized/interim speech fragments without leaving stray spaces. */
function joinSpeech(...parts: Array<string | null | undefined>): string {
  return parts
    .map((part) => (part ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

function roleplayReplyError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 502 || error.status === 503 || error.status === 504) {
      return "AI đang bận hoặc chưa sẵn sàng. Tin nhắn của bạn chưa được gửi — hãy thử lại.";
    }
    if (error.status === 402) {
      return "Bạn đã dùng hết lượt roleplay miễn phí hôm nay. Nâng cấp Pro để tiếp tục.";
    }
    if (error.status === 429) {
      return "Bạn thao tác hơi nhanh. Hãy chờ một chút rồi thử lại.";
    }
  }
  return "Không gửi được tin nhắn. Vui lòng thử lại.";
}

function ScenarioCard({
  scenario,
  disabled,
  onStart,
}: {
  scenario: RoleplayScenario;
  disabled: boolean;
  onStart: (level: string) => void;
}) {
  const [level, setLevel] = useState(scenario.level);

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-surface-3 px-2.5 py-1 text-[10.5px] font-bold text-muted">
          {scenario.category}
        </span>
        <span className="text-[10px] font-semibold text-muted">Roleplay</span>
      </div>
      <h3 className="mt-2 text-[15px] font-extrabold text-ink">{scenario.title}</h3>
      <p className="mt-1 min-h-[38px] text-[12px] leading-relaxed text-muted">{scenario.subtitle}</p>
      <label
        htmlFor={`roleplay-level-${scenario.id}`}
        className="mt-3 text-[10.5px] font-bold uppercase tracking-[.06em] text-muted"
      >
        Cấp độ AI
      </label>
      <select
        id={`roleplay-level-${scenario.id}`}
        value={level}
        onChange={(event) => setLevel(event.target.value)}
        disabled={disabled}
        className="mt-1 w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-[12.5px] font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50"
      >
        {scenario.levels.map((option) => (
          <option key={option} value={option}>
            CEFR {option}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onStart(level)}
        disabled={disabled}
        className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-[12.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        <HeadphonesIcon size={15} /> Bắt đầu gọi
      </button>
    </Card>
  );
}

export default function RoleplayPage() {
  const { account, refreshAccount } = useAuth();
  const camera = useLocalCamera();
  const scenariosQuery = useQuery({
    queryKey: ["roleplay-scenarios"],
    queryFn: ({ signal }) => getRoleplayScenarios(signal),
    retry: 1,
  });
  const scenarios = scenariosQuery.data ?? [];
  const [phase, setPhase] = useState<Phase>("pick");
  const [focusMode, setFocusMode] = useState(false);
  const [scenario, setScenario] = useState<RoleplayScenario | null>(null);
  const [sessionLevel, setSessionLevel] = useState<string | null>(null);
  const [topic, setTopic] = useState<string | null>(null);
  const [messages, setMessages] = useState<RoleplayMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [autoSend, setAutoSend] = useState(true);
  const [voiceWaiting, setVoiceWaiting] = useState(false);
  const [voiceWaitKey, setVoiceWaitKey] = useState(0);
  const [voiceDraftNotice, setVoiceDraftNotice] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(DEFAULT_ROLEPLAY_SPEECH_RATE);
  const [elapsed, setElapsed] = useState(0);
  const [roleplayQuota, setRoleplayQuota] = useState<{
    limit: number | null;
    remaining: number | null;
    unlimited: boolean;
  } | null>(null);

  const messagesRef = useRef<RoleplayMessage[]>([]);
  const scenarioRef = useRef<RoleplayScenario | null>(null);
  const levelRef = useRef<string | null>(null);
  const sendingRef = useRef(false);
  const mutedRef = useRef(false);
  const speechRateRef = useRef<number>(DEFAULT_ROLEPLAY_SPEECH_RATE);
  const liveTranscriptRef = useRef("");
  const autoSendRef = useRef(true);
  const voiceActiveRef = useRef(false);
  const finishingRef = useRef(false);
  const baseFinalRef = useRef("");
  const sessionFinalRef = useRef("");
  const sessionInterimRef = useRef("");
  const emptyEndCountRef = useRef(0);
  const graceTimerRef = useRef<number | null>(null);
  const restartTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const roleplayPersistRef = useRef<RoleplayPersistState | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  useEffect(() => {
    speechRateRef.current = speechRate;
  }, [speechRate]);

  useEffect(() => {
    if (phase !== "active") return;
    const t = window.setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "active") return;
    transcriptEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, phase]);

  useEffect(
    () => () => {
      voiceActiveRef.current = false;
      if (graceTimerRef.current !== null) window.clearTimeout(graceTimerRef.current);
      if (restartTimerRef.current !== null) window.clearTimeout(restartTimerRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
      abortRef.current?.abort();
      abortRef.current = null;
      if (roleplayPersistRef.current) {
        endRoleplayPersist(roleplayPersistRef.current);
        roleplayPersistRef.current = null;
      }
      if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    },
    []
  );

  // Pull fresh roleplay quota when the page opens, because the auth account is
  // only fetched once per login otherwise and turns may have been used already.
  useEffect(() => {
    void refreshAccount();
  }, [refreshAccount]);

  useEffect(() => {
    if (!account) return;
    const q = account.quota;
    if (q.roleplay_daily_limit === undefined && q.roleplay_remaining_today === undefined) {
      if (q.pro_active) setRoleplayQuota({ limit: null, remaining: null, unlimited: true });
      return;
    }
    setRoleplayQuota({
      limit: q.roleplay_daily_limit ?? null,
      remaining: q.roleplay_remaining_today ?? null,
      unlimited: q.pro_active || q.roleplay_daily_limit == null,
    });
  }, [account]);

  const quotaUnlimited = roleplayQuota?.unlimited ?? false;
  const quotaLimit = roleplayQuota?.limit ?? null;
  const quotaRemaining = roleplayQuota?.remaining ?? null;
  const quotaExhausted = roleplayQuota !== null && !quotaUnlimited && quotaRemaining === 0;
  const quotaText =
    roleplayQuota === null
      ? null
      : quotaUnlimited
        ? "Không giới hạn lượt roleplay"
        : quotaLimit !== null && quotaRemaining !== null
          ? `Còn ${quotaRemaining}/${quotaLimit} lượt roleplay hôm nay`
          : "Hết lượt roleplay miễn phí hôm nay";
  const categories = Array.from(new Set(scenarios.map((item) => item.category)));
  const activeTopic = topic && categories.includes(topic) ? topic : null;
  const visibleScenarios = activeTopic
    ? scenarios.filter((item) => item.category === activeTopic)
    : scenarios;

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined") window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  const speakReply = useCallback((text: string) => {
    if (mutedRef.current || typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = speechRateRef.current;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const sendMessage = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || !scenarioRef.current || sendingRef.current || quotaExhausted) return;
      stopSpeaking();
      setVoiceMsg(null);
      sendingRef.current = true;
      setSending(true);
      const previousHistory = messagesRef.current;
      const nextHistory: RoleplayMessage[] = [
        ...previousHistory,
        { role: "user", content: text },
      ];
      messagesRef.current = nextHistory;
      setMessages(nextHistory);
      setDraft("");
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const level = levelRef.current ?? scenarioRef.current.level;
        const { reply, daily_limit, remaining_today } = await getRoleplayReply(
          scenarioRef.current.id,
          nextHistory.slice(-ROLEPLAY_HISTORY_LIMIT),
          level,
          controller.signal
        );
        if (controller.signal.aborted || abortRef.current !== controller) return;
        const cleanReply = reply?.trim();
        if (!cleanReply) throw new Error("Empty roleplay reply");
        if (daily_limit !== undefined) {
          setRoleplayQuota({
            limit: daily_limit ?? null,
            remaining: remaining_today ?? null,
            unlimited: daily_limit == null,
          });
        }
        const withReply: RoleplayMessage[] = [
          ...nextHistory,
          { role: "assistant", content: cleanReply },
        ];
        messagesRef.current = withReply;
        setMessages(withReply);
        speakReply(cleanReply);
        const persistState = roleplayPersistRef.current;
        if (persistState) {
          queueRoleplayMessages(persistState, [
            { role: "user", content: text },
            { role: "assistant", content: cleanReply },
          ]);
        }
      } catch (error) {
        if (controller.signal.aborted || abortRef.current !== controller) return;
        messagesRef.current = previousHistory;
        setMessages(previousHistory);
        setDraft(text);
        if (error instanceof ApiError && error.status === 402) {
          setRoleplayQuota((current) => ({
            limit: current?.limit ?? null,
            remaining: 0,
            unlimited: false,
          }));
          setVoiceMsg(null);
        } else {
          setVoiceMsg(roleplayReplyError(error));
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          sendingRef.current = false;
          setSending(false);
        }
      }
    },
    [quotaExhausted, speakReply, stopSpeaking]
  );

  const clearVoiceTimers = useCallback(() => {
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const finishVoiceTurn = useCallback(
    (mode: "send" | "draft" | "cancel") => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      voiceActiveRef.current = false;
      clearVoiceTimers();
      const text = joinSpeech(
        baseFinalRef.current,
        sessionFinalRef.current,
        sessionInterimRef.current
      );
      const current = recognitionRef.current;
      recognitionRef.current = null;
      if (current) {
        try {
          current.abort();
        } catch {
          /* ignore */
        }
      }
      baseFinalRef.current = "";
      sessionFinalRef.current = "";
      sessionInterimRef.current = "";
      emptyEndCountRef.current = 0;
      liveTranscriptRef.current = "";
      setLiveTranscript("");
      setListening(false);
      setVoiceWaiting(false);
      if (mode === "cancel") {
        setVoiceDraftNotice(false);
        finishingRef.current = false;
        return;
      }
      if (!text) {
        if (mode === "send") setVoiceMsg("Chưa nghe thấy bạn nói. Hãy thử lại.");
        setVoiceDraftNotice(false);
        finishingRef.current = false;
        return;
      }
      if (mode === "send" && !sendingRef.current && !quotaExhausted) {
        setVoiceDraftNotice(false);
        setVoiceMsg(null);
        void sendMessage(text);
      } else {
        setDraft((previous) => joinSpeech(previous, text));
        setVoiceDraftNotice(true);
      }
      finishingRef.current = false;
    },
    [clearVoiceTimers, quotaExhausted, sendMessage]
  );

  const armGraceTimer = useCallback(() => {
    if (graceTimerRef.current !== null) window.clearTimeout(graceTimerRef.current);
    setVoiceWaiting(true);
    setVoiceWaitKey((key) => key + 1);
    graceTimerRef.current = window.setTimeout(() => {
      graceTimerRef.current = null;
      finishVoiceTurn(autoSendRef.current ? "send" : "draft");
    }, ROLEPLAY_VOICE_GRACE_MS);
  }, [finishVoiceTurn]);

  const startRecognition = useCallback(() => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    let rec: SpeechRecognitionLike;
    try {
      rec = new Ctor();
    } catch {
      voiceActiveRef.current = false;
      setListening(false);
      setVoiceMsg("Không thể bật micro. Bạn có thể nhập câu trả lời.");
      return;
    }
    try {
      rec.lang = "en-US";
      // Continuous sessions keep listening through short thinking pauses so the
      // app can apply its own grace period instead of the browser's fast cutoff.
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (event) => {
        if (recognitionRef.current !== rec || !voiceActiveRef.current) return;
        let finals = "";
        let interims = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const piece = result[0]?.transcript ?? "";
          if (result.isFinal) finals += ` ${piece}`;
          else interims += ` ${piece}`;
        }
        const previousFinal = sessionFinalRef.current;
        sessionFinalRef.current = finals.trim();
        sessionInterimRef.current = interims.trim();
        const combined = joinSpeech(
          baseFinalRef.current,
          sessionFinalRef.current,
          sessionInterimRef.current
        );
        if (combined) {
          emptyEndCountRef.current = 0;
          setVoiceMsg(null);
        }
        liveTranscriptRef.current = combined;
        setLiveTranscript(combined);
        if (!combined) return;
        if (sessionInterimRef.current) {
          // The learner resumed speaking: cancel the countdown and keep the
          // session open. A later final result will arm it again.
          if (graceTimerRef.current !== null) {
            window.clearTimeout(graceTimerRef.current);
            graceTimerRef.current = null;
          }
          setVoiceWaiting(false);
        } else if (
          sessionFinalRef.current &&
          sessionFinalRef.current !== previousFinal
        ) {
          armGraceTimer();
        }
      };
      rec.onerror = (event) => {
        if (recognitionRef.current !== rec || !voiceActiveRef.current) return;
        if (event.error === "aborted") return;
        const heard = joinSpeech(
          baseFinalRef.current,
          sessionFinalRef.current,
          sessionInterimRef.current
        );
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceMsg("Không thể truy cập micro. Hãy cấp quyền micro và thử lại.");
        } else if (event.error === "no-speech") {
          setVoiceMsg("Chưa nghe thấy bạn nói. Hãy thử lại.");
        } else if (event.error === "network") {
          setVoiceMsg("Lỗi mạng khi nhận diện giọng nói. Bạn có thể nhập câu trả lời.");
        } else {
          setVoiceMsg("Không nhận diện được giọng nói. Bạn có thể nhập câu trả lời.");
        }
        // Preserve anything already heard instead of dropping the learner's
        // words; an empty turn is simply cancelled.
        finishVoiceTurn(heard ? "draft" : "cancel");
      };
      rec.onend = () => {
        if (recognitionRef.current !== rec || !voiceActiveRef.current) return;
        recognitionRef.current = null;
        const sessionText = joinSpeech(
          sessionFinalRef.current,
          sessionInterimRef.current
        );
        sessionFinalRef.current = "";
        sessionInterimRef.current = "";
        if (sessionText) {
          baseFinalRef.current = joinSpeech(baseFinalRef.current, sessionText);
          emptyEndCountRef.current = 0;
        } else {
          emptyEndCountRef.current += 1;
        }
        const combined = baseFinalRef.current;
        liveTranscriptRef.current = combined;
        setLiveTranscript(combined);
        if (!combined && emptyEndCountRef.current >= ROLEPLAY_VOICE_MAX_EMPTY_ENDS) {
          clearVoiceTimers();
          voiceActiveRef.current = false;
          setListening(false);
          setVoiceWaiting(false);
          setVoiceMsg("Chưa nghe thấy bạn nói. Hãy thử lại.");
          return;
        }
        // Android and some engines end a continuous session after an utterance.
        // Keep the same grace period and restart until the learner is done.
        if (combined && graceTimerRef.current === null) armGraceTimer();
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (voiceActiveRef.current && recognitionRef.current === null) {
            startRecognition();
          }
        }, 220);
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      recognitionRef.current = null;
      voiceActiveRef.current = false;
      clearVoiceTimers();
      setListening(false);
      setVoiceWaiting(false);
      setVoiceMsg("Không thể bật micro. Bạn có thể nhập câu trả lời.");
      liveTranscriptRef.current = "";
      setLiveTranscript("");
    }
  }, [armGraceTimer, clearVoiceTimers, finishVoiceTurn]);

  const startListening = useCallback(() => {
    if (sendingRef.current || quotaExhausted) return;
    if (!speechSupported) {
      setVoiceMsg("Trình duyệt này không hỗ trợ nhận diện giọng nói — bạn vẫn có thể nhập câu trả lời.");
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    if (!(w.SpeechRecognition || w.webkitSpeechRecognition)) return;
    clearVoiceTimers();
    voiceActiveRef.current = false;
    const previous = recognitionRef.current;
    recognitionRef.current = null;
    if (previous) {
      try {
        previous.abort();
      } catch {
        /* ignore */
      }
    }
    baseFinalRef.current = "";
    sessionFinalRef.current = "";
    sessionInterimRef.current = "";
    emptyEndCountRef.current = 0;
    liveTranscriptRef.current = "";
    setLiveTranscript("");
    setVoiceDraftNotice(false);
    setVoiceWaiting(false);
    setListening(true);
    setVoiceMsg(null);
    voiceActiveRef.current = true;
    startRecognition();
  }, [clearVoiceTimers, quotaExhausted, speechSupported, startRecognition]);

  const stopListening = useCallback(() => {
    finishVoiceTurn("cancel");
  }, [finishVoiceTurn]);

  const sendVoiceNow = useCallback(() => {
    if (sendingRef.current || quotaExhausted) return;
    setVoiceMsg(null);
    finishVoiceTurn("send");
  }, [finishVoiceTurn, quotaExhausted]);

  const handleVoice = useCallback(() => {
    if (listening) {
      sendVoiceNow();
    } else {
      setVoiceMsg(null);
      startListening();
    }
  }, [listening, sendVoiceNow, startListening]);

  const handleToggleAutoSend = useCallback((next: boolean) => {
    autoSendRef.current = next;
    setAutoSend(next);
    if (next) setVoiceDraftNotice(false);
  }, []);

  const startSession = useCallback(
    (next: RoleplayScenario, chosenLevel?: string) => {
      if (roleplayPersistRef.current) {
        endRoleplayPersist(roleplayPersistRef.current);
        roleplayPersistRef.current = null;
      }
      abortRef.current?.abort();
      abortRef.current = null;
      sendingRef.current = false;
      setSending(false);
      camera.stop();
      stopSpeaking();
      stopListening();
      const level = chosenLevel && next.levels.includes(chosenLevel) ? chosenLevel : next.level;
      const opening: RoleplayMessage = { role: "assistant", content: next.opening };
      setScenario(next);
      scenarioRef.current = next;
      setSessionLevel(level);
      levelRef.current = level;
      setMessages([opening]);
      messagesRef.current = [opening];
      setDraft("");
      setVoiceMsg(null);
      setLiveTranscript("");
      liveTranscriptRef.current = "";
      setElapsed(0);
      setFocusMode(true);
      setPhase("active");
      roleplayPersistRef.current = beginRoleplayPersist({
        scenarioId: next.id,
        scenarioTitle: next.title,
        level,
        openingMessage: next.opening,
      });
      speakReply(next.opening);
    },
    [camera.stop, speakReply, stopListening, stopSpeaking]
  );

  const endSession = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
    setFocusMode(false);
    camera.stop();
    stopListening();
    stopSpeaking();
    if (roleplayPersistRef.current) {
      endRoleplayPersist(roleplayPersistRef.current);
      roleplayPersistRef.current = null;
    }
    setPhase("ended");
  }, [camera.stop, stopListening, stopSpeaking]);

  const resetToPicker = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
    setFocusMode(false);
    camera.stop();
    stopListening();
    stopSpeaking();
    setScenario(null);
    setSessionLevel(null);
    levelRef.current = null;
    setMessages([]);
    messagesRef.current = [];
    setVoiceMsg(null);
    if (roleplayPersistRef.current) {
      endRoleplayPersist(roleplayPersistRef.current);
      roleplayPersistRef.current = null;
    }
    setPhase("pick");
  }, [camera.stop, stopListening, stopSpeaking]);

  useHistoryLayer(phase !== "pick", resetToPicker, "roleplay-call");

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) stopSpeaking();
  };

  const toggleFocusMode = useCallback(() => {
    setFocusMode((current) => !current);
  }, []);

  const handleSpeechRateChange = useCallback((rate: number) => {
    setSpeechRate(rate);
  }, []);

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const userTurns = messages.filter((m) => m.role === "user").length;
  const quotaPill = quotaText ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 text-[11.5px] font-semibold text-muted">
      <HeadphonesIcon size={12} /> {quotaText}
    </span>
  ) : null;
  const levelPill = sessionLevel ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-brand-soft px-2.5 py-1 text-[11.5px] font-extrabold text-brand-deep">
      CEFR {sessionLevel}
    </span>
  ) : null;
  const quotaNotice = quotaExhausted ? (
    <div
      role="alert"
      className="rounded-card border border-[#FED7AA] bg-amber-soft p-4 text-[13px] leading-relaxed text-amber-deep"
    >
      <b className="block text-[14px]">Hết lượt roleplay miễn phí hôm nay</b>
      <p className="mt-1">
        Bạn đã dùng hết lượt roleplay miễn phí trong ngày. Nâng cấp Pro để trò chuyện không giới hạn.
      </p>
      <Link href="/pricing" className="mt-2 inline-flex font-bold text-brand-deep underline">
        Nâng cấp Pro →
      </Link>
    </div>
  ) : null;

  if (phase === "pick") {
    return (
      <div className="max-w-6xl">
        <div className="mb-4">
          <PageTitle
            title="Live AI Roleplay"
            sub="Gọi thoại nhập vai bằng tiếng Anh — chọn chủ đề, cấp độ CEFR rồi nói hoặc nhập câu trả lời."
          />
        </div>
        <div className="relative mb-5 overflow-hidden rounded-card border border-[#A7F3D0] bg-gradient-to-r from-brand-soft via-surface to-surface p-5">
          <div className="relative z-10 max-w-full sm:max-w-[70%]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7F3D0] bg-surface px-2.5 py-1 text-[11px] font-extrabold text-brand-deep">
              <HeadphonesIcon size={13} /> Live AI call
            </span>
            <h2 className="mt-2 text-xl font-extrabold text-ink">Luyện hội thoại thật, không sợ sai.</h2>
            <p className="mt-1 text-sm text-muted">
              Chọn một tình huống quen thuộc rồi trả lời bằng tiếng Anh — AI sẽ hỏi tiếp như người bản xứ.
            </p>
            {quotaPill && <div className="mt-2">{quotaPill}</div>}
          </div>
          <EnglaVoxCoreMascot
            pose="headset"
            height={120}
            motion="float"
            className="pointer-events-none absolute bottom-1 right-4 hidden sm:block"
          />
        </div>
        {quotaNotice && <div className="mb-5">{quotaNotice}</div>}
        {scenariosQuery.isLoading ? (
          <div
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            role="status"
            aria-live="polite"
          >
            <span className="sr-only">Đang tải danh sách tình huống…</span>
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-[236px]" />
            ))}
          </div>
        ) : scenariosQuery.isError ? (
          <Card className="p-5">
            <b className="block text-sm font-extrabold text-ink">Không tải được danh sách tình huống</b>
            <p role="alert" className="mt-1 text-sm text-muted">
              Kiểm tra kết nối rồi thử lại.
            </p>
            <button
              type="button"
              onClick={() => void scenariosQuery.refetch()}
              className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white"
            >
              Thử lại
            </button>
          </Card>
        ) : scenarios.length === 0 ? (
          <Card className="p-5 text-sm text-muted">Chưa có tình huống nào được cấu hình.</Card>
        ) : (
          <>
            <div
              className="mb-4 flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Lọc tình huống theo chủ đề"
            >
              <span className="mr-1 text-[11.5px] font-semibold text-muted">Chủ đề:</span>
              <button
                type="button"
                onClick={() => setTopic(null)}
                aria-pressed={activeTopic === null}
                className={`rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                  activeTopic === null
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-ink hover:bg-surface-3"
                }`}
              >
                Tất cả
              </button>
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  onClick={() => setTopic(category)}
                  aria-pressed={activeTopic === category}
                  className={`rounded-full border px-3 py-1.5 text-[11.5px] font-bold transition-colors ${
                    activeTopic === category
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-ink hover:bg-surface-3"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {visibleScenarios.map((s) => (
                <ScenarioCard
                  key={s.id}
                  scenario={s}
                  disabled={quotaExhausted}
                  onStart={(level) => startSession(s, level)}
                />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  if (phase === "ended" && scenario) {
    return (
      <div className="max-w-4xl">
        <Card className="relative overflow-hidden p-6">
          <div className="flex flex-col items-center py-6 text-center">
            <EnglaVoxMascot state="farewell" size={150} motion="float" decorative={false} />
            <h1 className="mt-2 text-xl font-extrabold text-ink">Phiên luyện kết thúc</h1>
            <p className="mt-1 text-sm text-muted">
              Bạn đã trao đổi {userTurns} lượt trong {mmss} với {scenario.title}.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startSession(scenario, sessionLevel ?? scenario.level)}
                disabled={quotaExhausted}
                className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Luyện lại tình huống này
              </button>
              <button
                type="button"
                onClick={resetToPicker}
                className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink"
              >
                Chọn tình huống khác
              </button>
            </div>
            {(levelPill || quotaPill) && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {levelPill}
                {quotaPill}
              </div>
            )}
            {quotaNotice && <div className="mt-3 w-full text-left">{quotaNotice}</div>}
          </div>
        </Card>
      </div>
    );
  }

  if (!scenario) return null;

  return (
    <RoleplayCallRoom
      scenario={scenario}
      level={sessionLevel ?? scenario.level}
      focusMode={focusMode}
      elapsed={mmss}
      messages={messages}
      liveTranscript={liveTranscript}
      draft={draft}
      onDraftChange={(value) => {
        setDraft(value);
        if (voiceDraftNotice) setVoiceDraftNotice(false);
      }}
      onSend={(event) => {
        event.preventDefault();
        setVoiceDraftNotice(false);
        void sendMessage(draft);
      }}
      onQuickReply={(text) => void sendMessage(text)}
      sending={sending}
      listening={listening}
      speaking={speaking}
      speechSupported={speechSupported}
      voiceMsg={voiceMsg}
      autoSend={autoSend}
      onToggleAutoSend={handleToggleAutoSend}
      voiceWaiting={voiceWaiting}
      voiceWaitKey={voiceWaitKey}
      voiceDraftNotice={voiceDraftNotice}
      muted={muted}
      onToggleMute={toggleMute}
      onVoice={handleVoice}
      onEnd={endSession}
      onToggleFocus={toggleFocusMode}
      onResetToPicker={resetToPicker}
      quotaExhausted={quotaExhausted}
      quotaText={quotaText}
      quotaNotice={quotaNotice}
      camera={camera}
      speechRate={speechRate}
      onSpeechRateChange={handleSpeechRateChange}
      transcriptEndRef={transcriptEndRef}
    />
  );
}
