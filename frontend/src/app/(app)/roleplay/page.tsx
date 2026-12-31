"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, PageTitle, Skeleton } from "@/components/ui";
import { EnglaVoxMascot } from "@/components/EnglaVoxMascot";
import { EnglaVoxCoreMascot } from "@/components/EnglaVoxCoreMascot";
import { ApiError, getRoleplayReply, getRoleplayScenarios } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  AlertTriangleIcon,
  HeadphonesIcon,
  MicIcon,
  PhoneOffIcon,
  SendIcon,
  Volume2Icon,
  VolumeXIcon,
} from "@/components/Icons";
import {
  ROLEPLAY_HISTORY_LIMIT,
  type RoleplayMessage,
  type RoleplayScenario,
} from "@/lib/roleplay";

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
  const scenariosQuery = useQuery({
    queryKey: ["roleplay-scenarios"],
    queryFn: ({ signal }) => getRoleplayScenarios(signal),
    retry: 1,
  });
  const scenarios = scenariosQuery.data ?? [];
  const [phase, setPhase] = useState<Phase>("pick");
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
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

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
      try {
        recognitionRef.current?.abort();
      } catch {
        /* ignore */
      }
      abortRef.current?.abort();
      abortRef.current = null;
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
    utterance.rate = 0.95;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    setListening(false);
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

  const startListening = useCallback(() => {
    if (!speechSupported) {
      setVoiceMsg("Trình duyệt này không hỗ trợ nhận diện giọng nói — bạn có thể nhập câu trả lời.");
      return;
    }
    if (listening) {
      stopListening();
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = "en-US";
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (event) => {
        let text = "";
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          if (result.isFinal && result[0]?.transcript) text += result[0].transcript;
        }
        if (text.trim()) {
          setListening(false);
          void sendMessage(text);
        }
      };
      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          setVoiceMsg("Không thể truy cập micro. Hãy cấp quyền micro và thử lại.");
        } else if (event.error === "no-speech") {
          setVoiceMsg("Chưa nghe thấy bạn nói. Hãy thử lại.");
        } else if (event.error === "network") {
          setVoiceMsg("Lỗi mạng khi nhận diện giọng nói. Bạn có thể nhập câu trả lời.");
        } else {
          setVoiceMsg("Không nhận diện được giọng nói. Bạn có thể nhập câu trả lời.");
        }
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setListening(true);
      setVoiceMsg(null);
    } catch {
      setVoiceMsg("Không thể bật micro. Bạn có thể nhập câu trả lời.");
      setListening(false);
    }
  }, [speechSupported, listening, sendMessage, stopListening]);

  const startSession = useCallback(
    (next: RoleplayScenario, chosenLevel?: string) => {
      abortRef.current?.abort();
      abortRef.current = null;
      sendingRef.current = false;
      setSending(false);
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
      setElapsed(0);
      setPhase("active");
      speakReply(next.opening);
    },
    [speakReply, stopListening, stopSpeaking]
  );

  const endSession = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
    stopListening();
    stopSpeaking();
    setPhase("ended");
  }, [stopListening, stopSpeaking]);

  const resetToPicker = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setSending(false);
    stopListening();
    stopSpeaking();
    setScenario(null);
    setSessionLevel(null);
    levelRef.current = null;
    setMessages([]);
    messagesRef.current = [];
    setVoiceMsg(null);
    setPhase("pick");
  }, [stopListening, stopSpeaking]);

  const toggleMute = () => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) stopSpeaking();
  };

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const userTurns = messages.filter((m) => m.role === "user").length;
  const status = sending
    ? "AI đang trả lời…"
    : listening
      ? "Đang nghe bạn nói…"
      : speaking
        ? "AI đang nói…"
        : quotaExhausted
          ? "Hết lượt hôm nay"
          : "AI đang chờ bạn…";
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
    <div className="max-w-6xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[.08em] text-muted">Live AI call</div>
          <h1 className="mt-1 text-2xl font-extrabold text-ink">{scenario.title}</h1>
          <p className="mt-1 text-sm text-muted">{scenario.subtitle}</p>
          {(levelPill || quotaPill) && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {levelPill}
              {quotaPill}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={resetToPicker}
          className="rounded-xl border border-line bg-surface px-3.5 py-2 text-[12.5px] font-bold text-ink hover:bg-surface-3"
        >
          Đổi tình huống
        </button>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] lg:items-start">
        <div className="space-y-4">
          <div className="relative min-h-[280px] overflow-hidden rounded-card border border-[#A7F3D0] bg-[linear-gradient(135deg,#053B2C_0%,#065F46_42%,#059669_78%,#10B981_110%)] p-5 text-white">
            <div
              className="pointer-events-none absolute -bottom-24 -right-16 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(110,231,183,.36),transparent_65%)]"
              aria-hidden
            />
            <div className="relative z-10 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[.1em] text-white/80">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#F87171]" aria-hidden />
              Đang diễn ra
              <span className="ml-auto rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold normal-case tracking-normal tabular">
                {mmss}
              </span>
            </div>
            <div className="relative z-10 mt-2 max-w-[70%]">
              <div className="text-[20px] font-extrabold">{scenario.title}</div>
              <div className="mt-0.5 text-[12px] text-white/80">{scenario.subtitle}</div>
            </div>
            <div className="pointer-events-none absolute right-4 top-1/2 z-10 hidden -translate-y-1/2 sm:block">
              <div className="grid h-[168px] w-[168px] place-items-center overflow-hidden rounded-[30px] border border-white/40 bg-gradient-to-b from-[#ECFDF5] to-[#D1FAE5] shadow-[0_22px_38px_-18px_rgba(0,0,0,.4)]">
                <EnglaVoxCoreMascot pose="headset" height={140} motion="float" />
              </div>
            </div>
            <div className="absolute inset-x-5 bottom-5 z-10 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={startListening}
                aria-pressed={listening}
                aria-label={listening ? "Dừng nghe" : "Bắt đầu nói"}
                title={speechSupported ? (listening ? "Dừng nghe" : "Nói câu trả lời") : "Trình duyệt không hỗ trợ nhận diện giọng nói"}
                disabled={sending || quotaExhausted}
                className={`grid h-10 w-10 place-items-center rounded-full border transition-colors disabled:opacity-40 ${
                  listening
                    ? "border-brand bg-brand text-white"
                    : "border-white/25 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <MicIcon size={17} />
              </button>
              <button
                type="button"
                onClick={endSession}
                aria-label="Kết thúc cuộc gọi"
                title="Kết thúc cuộc gọi"
                className="grid h-10 w-10 place-items-center rounded-full border border-danger bg-danger text-white shadow-[0_10px_20px_-8px_rgba(244,63,94,.65)]"
              >
                <PhoneOffIcon size={17} />
              </button>
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
                aria-pressed={muted}
                title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20"
              >
                {muted ? <VolumeXIcon size={17} /> : <Volume2Icon size={17} />}
              </button>
              {listening && (
                <span className="wavebar text-[#A7F3D0]" aria-hidden>
                  <i /><i /><i /><i /><i />
                </span>
              )}
              <span className="ml-auto text-[11px] text-white/80" aria-live="polite">
                {status}
              </span>
            </div>
          </div>

          {quotaExhausted ? (
            quotaNotice
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void sendMessage(draft);
              }}
              className="flex gap-2 rounded-card border border-line bg-surface p-2.5"
            >
              <label htmlFor="roleplay-draft" className="sr-only">
                Câu trả lời của bạn
              </label>
              <input
                id="roleplay-draft"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={scenario.placeholder}
                autoComplete="off"
                disabled={sending}
                className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                disabled={sending || !draft.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {sending ? "Đang gửi…" : (
                  <>
                    <SendIcon size={15} /> Gửi
                  </>
                )}
              </button>
            </form>
          )}

          {!quotaExhausted && !speechSupported && (
            <p className="text-[11.5px] text-muted">
              Trình duyệt này không hỗ trợ nhận diện giọng nói — bạn vẫn có thể nhập câu trả lời.
            </p>
          )}
          {voiceMsg && (
            <p role="alert" className="flex items-start gap-1.5 text-[12px] text-amber-deep">
              <AlertTriangleIcon size={14} className="mt-0.5 shrink-0" /> {voiceMsg}
            </p>
          )}

          {!quotaExhausted && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11.5px] font-semibold text-muted">Gợi ý:</span>
              {scenario.hints.map((hint) => (
                <button
                  key={hint}
                  type="button"
                  onClick={() => void sendMessage(hint)}
                  disabled={sending}
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11.5px] font-semibold text-ink hover:bg-surface-3 disabled:opacity-50"
                >
                  {hint}
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="rounded-card border border-line bg-surface p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">Transcript</div>
              <div className="mt-0.5 text-[11.5px] text-muted">AI trả lời bằng tiếng Anh · bạn có thể nói hoặc gõ</div>
            </div>
          </div>
          <div className="max-h-[440px] space-y-2.5 overflow-y-auto pr-1" aria-live="polite">
            {messages.map((m, i) =>
              m.role === "assistant" ? (
                <div key={i} className="flex items-start gap-2">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-brand-soft text-[10px] font-extrabold text-brand-deep">
                    AI
                  </span>
                  <p className="max-w-[85%] rounded-xl border border-line bg-surface-2 px-3 py-2 text-[12.5px] leading-relaxed text-ink">
                    {m.content}
                  </p>
                </div>
              ) : (
                <div key={i} className="flex items-start justify-end gap-2">
                  <p className="max-w-[85%] rounded-xl border border-[#A7F3D0] bg-brand-soft px-3 py-2 text-[12.5px] leading-relaxed text-brand-deep">
                    {m.content}
                  </p>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] bg-surface-3 text-[10px] font-extrabold text-muted">
                    You
                  </span>
                </div>
              )
            )}
            <div ref={transcriptEndRef} />
          </div>
          {sending && (
            <div className="mt-3 flex items-center gap-2 text-[11.5px] text-muted">
              <EnglaVoxMascot state="analyzing" size={38} motion="float" />
              AI đang soạn câu trả lời…
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
