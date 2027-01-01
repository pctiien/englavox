"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { EnglaVoxCoreMascot } from "@/shared/ui/EnglaVoxCoreMascot";
import {
  AlertTriangleIcon,
  ArrowUpIcon,
  CallEndIcon,
  CameraIcon,
  CheckIcon,
  ExpandIcon,
  HeadphonesIcon,
  LockIcon,
  MicIcon,
  MinimizeIcon,
  SendIcon,
  SwitchCameraIcon,
  Volume2Icon,
  VolumeXIcon,
} from "@/shared/ui/Icons";
import {
  ROLEPLAY_SPEECH_RATES,
  ROLEPLAY_TRANSCRIPT_PAGE_SIZE,
  ROLEPLAY_VOICE_GRACE_MS,
  formatSpeechRate,
  type RoleplayMessage,
  type RoleplayScenario,
} from "@/features/roleplay/lib/roleplay";
import type { LocalCamera } from "@/features/roleplay/lib/useLocalCamera";

interface RoleplayCallRoomProps {
  scenario: RoleplayScenario;
  level: string;
  focusMode: boolean;
  elapsed: string;
  messages: RoleplayMessage[];
  liveTranscript: string;
  draft: string;
  onDraftChange: (value: string) => void;
  onSend: (event: FormEvent) => void;
  onQuickReply: (text: string) => void;
  sending: boolean;
  listening: boolean;
  speaking: boolean;
  speechSupported: boolean;
  voiceMsg: string | null;
  autoSend: boolean;
  onToggleAutoSend: (next: boolean) => void;
  voiceWaiting: boolean;
  voiceWaitKey: number;
  voiceDraftNotice: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onVoice: () => void;
  onEnd: () => void;
  onToggleFocus: () => void;
  onResetToPicker: () => void;
  quotaExhausted: boolean;
  quotaText: string | null;
  quotaNotice: ReactNode;
  camera: LocalCamera;
  speechRate: number;
  onSpeechRateChange: (rate: number) => void;
  transcriptEndRef: RefObject<HTMLDivElement>;
}

const iconButton =
  "grid h-[38px] w-[38px] place-items-center rounded-full border border-white/15 bg-white/[0.065] text-[#E5F5ED] transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 sm:h-[42px] sm:w-[42px]";

const menuOption =
  "flex flex-col items-center gap-0.5 rounded-[13px] border border-white/10 bg-white/[0.04] px-1 py-2 text-[#C4D8CE] transition-colors hover:bg-white/10 sm:py-2.5";

function statusCopy(
  sending: boolean,
  listening: boolean,
  speaking: boolean,
  quotaExhausted: boolean,
  voiceWaiting: boolean,
  autoSend: boolean
) {
  if (sending) return { title: "AI đang trả lời...", hint: "Đang chờ phản hồi từ EnglaVox" };
  if (listening && voiceWaiting) {
    return {
      title: "Đang chờ bạn nói tiếp...",
      hint: autoSend ? "Tự gửi sau 1,5s" : "Sẽ đưa vào ô nhập",
    };
  }
  if (listening) return { title: "Đang nghe bạn nói...", hint: "Nói tiếp hoặc nhấn Gửi ngay" };
  if (speaking) return { title: "AI đang nói...", hint: "Bạn có thể nói hoặc gõ câu trả lời" };
  if (quotaExhausted) return { title: "Hết lượt hôm nay", hint: "Nâng cấp Pro để tiếp tục luyện" };
  return { title: "AI đang chờ bạn...", hint: "Nhấn “Nói” để bắt đầu trả lời" };
}

export function RoleplayCallRoom({
  scenario,
  level,
  focusMode,
  elapsed,
  messages,
  liveTranscript,
  draft,
  onDraftChange,
  onSend,
  onQuickReply,
  sending,
  listening,
  speaking,
  speechSupported,
  voiceMsg,
  autoSend,
  onToggleAutoSend,
  voiceWaiting,
  voiceWaitKey,
  voiceDraftNotice,
  muted,
  onToggleMute,
  onVoice,
  onEnd,
  onToggleFocus,
  onResetToPicker,
  quotaExhausted,
  quotaText,
  quotaNotice,
  camera,
  speechRate,
  onSpeechRateChange,
  transcriptEndRef,
}: RoleplayCallRoomProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const speedPanelRef = useRef<HTMLDivElement>(null);
  const speedButtonRef = useRef<HTMLButtonElement>(null);
  const [speedOpen, setSpeedOpen] = useState(false);
  const [hiddenCount, setHiddenCount] = useState(() =>
    Math.max(0, messages.length - ROLEPLAY_TRANSCRIPT_PAGE_SIZE)
  );
  const visibleMessages = messages.slice(hiddenCount);

  const cameraOn = camera.status === "on";
  const cameraRequesting = camera.status === "requesting";
  const cameraError = camera.error;
  const voiceDisabled = sending || quotaExhausted;
  const status = statusCopy(
    sending,
    listening,
    speaking,
    quotaExhausted,
    voiceWaiting,
    autoSend
  );
  const liveText = liveTranscript.trim() || "Đang nghe…";

  useEffect(() => {
    if (!focusMode) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    rootRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [focusMode]);

  useEffect(() => {
    if (!speedOpen) return;
    const closeOnOutside = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (speedPanelRef.current?.contains(target)) return;
      if (speedButtonRef.current?.contains(target)) return;
      setSpeedOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, [speedOpen]);

  useEffect(() => {
    if (!speedOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setSpeedOpen(false);
      }
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [speedOpen]);

  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (speedOpen) {
          setSpeedOpen(false);
        } else {
          onToggleFocus();
        }
        return;
      }
      if (event.key !== "Tab") return;

      const root = rootRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(
        (element) =>
          element.getClientRects().length > 0 &&
          element.getAttribute("aria-hidden") !== "true" &&
          !element.closest("[inert]")
      );
      if (focusable.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first || document.activeElement === root) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [focusMode, onToggleFocus, speedOpen]);

  const toggleFocus = () => {
    setSpeedOpen(false);
    onToggleFocus();
  };

  return (
    <div
      ref={rootRef}
      role={focusMode ? "dialog" : undefined}
      aria-modal={focusMode ? true : undefined}
      aria-label="Cuộc gọi Live AI Roleplay"
      tabIndex={focusMode ? -1 : undefined}
      className={
        focusMode
          ? "fixed inset-0 z-[80] flex min-h-0 flex-col overflow-hidden text-[#EAF7F0] outline-none"
          : "relative flex h-[calc(100dvh-7.5rem)] min-h-[680px] flex-col overflow-hidden rounded-[30px] border border-[#A7F3D0]/20 text-[#EAF7F0] shadow-[0_30px_70px_-40px_rgba(4,19,15,.65)] outline-none"
      }
      style={{
        background:
          "radial-gradient(900px 650px at 82% 0%, rgba(16,185,129,.19), transparent 62%), radial-gradient(760px 500px at 12% 100%, rgba(5,150,105,.16), transparent 64%), linear-gradient(145deg,#03110D 0%,#041A14 48%,#05261D 100%)",
      }}
    >
      <header className="flex h-[58px] shrink-0 items-center justify-between gap-2 border-b border-white/[0.075] bg-[#03110D]/45 px-3 sm:h-[70px] sm:gap-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Image
            src="/brand/logo.png"
            alt=""
            width={34}
            height={34}
            className="h-8 w-8 shrink-0 rounded-[11px] sm:h-[34px] sm:w-[34px]"
          />
          <span className="shrink-0 text-[15px] font-extrabold tracking-[-.03em] text-[#F5FFF9] sm:text-[18px]">
            Engla<span className="text-[#6EE7B7]">Vox</span>
          </span>
          <span className="hidden h-5 w-px bg-white/15 sm:block" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-[11px] font-bold text-[#D7EDE2] sm:text-[13px]">
            {scenario.title}
          </span>
          <span className="rounded-full border border-[#A7F3D0]/25 bg-[#10B981]/15 px-2 py-1 text-[9px] font-extrabold text-[#C9FBE5] sm:px-2.5 sm:text-[11px]">
            CEFR {level}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {quotaText && (
            <span className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.045] px-2.5 py-1.5 text-[10.5px] font-bold text-[#B7D4C7] xl:inline-flex">
              <HeadphonesIcon size={13} /> {quotaText}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.045] px-2 py-1 text-[10px] font-extrabold tabular tracking-wide text-[#EFFBF5] sm:gap-2 sm:px-2.5 sm:py-1.5 sm:text-[11.5px]"
            aria-label={`Thời gian cuộc gọi ${elapsed}`}
          >
            <i className="block h-1.5 w-1.5 rounded-full bg-[#F87171] shadow-[0_0_0_4px_rgba(248,113,113,.1)]" aria-hidden />
            {elapsed}
          </span>
          {!focusMode && (
            <button
              type="button"
              onClick={onResetToPicker}
              className="hidden rounded-full border border-white/10 bg-white/[0.055] px-2.5 py-1.5 text-[10.5px] font-bold text-[#D5EADF] hover:bg-white/10 sm:inline-flex"
            >
              Đổi tình huống
            </button>
          )}
          <button
            type="button"
            onClick={toggleFocus}
            aria-label={focusMode ? "Thu nhỏ cuộc gọi, quay lại trang roleplay" : "Mở rộng cuộc gọi"}
            title={focusMode ? "Quay lại trang roleplay, cuộc gọi vẫn tiếp tục" : "Mở rộng cuộc gọi"}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.055] px-2 py-1.5 text-[10.5px] font-bold text-[#D5EADF] hover:bg-white/10 sm:px-2.5"
          >
            {focusMode ? <MinimizeIcon size={14} /> : <ExpandIcon size={14} />}
            <span className="hidden sm:inline">{focusMode ? "Thu nhỏ" : "Mở rộng"}</span>
          </button>
        </div>
      </header>

      <main className="relative flex min-h-0 flex-1 flex-col gap-3 p-3 pb-[96px] sm:gap-4 sm:p-5 sm:pb-[102px] lg:grid lg:grid-cols-[minmax(0,1fr)_372px]">
        <section
          className="relative h-[286px] min-h-0 shrink-0 overflow-hidden rounded-[24px] border border-[#A7F3D0]/22 sm:rounded-[28px] lg:h-auto"
          aria-label="AI đang gọi"
          style={{
            background:
              "linear-gradient(135deg,#064D3B 0%,#047857 35%,#059669 68%,#10B981 116%)",
            boxShadow: "0 26px 54px -30px rgba(16,185,129,.45)",
          }}
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(650px 440px at 82% 45%, rgba(167,243,208,.28), transparent 64%)",
            }}
            aria-hidden
          />
          <div className="relative z-10 max-w-[58%] px-5 pt-5 sm:px-7 sm:pt-7 lg:px-9 lg:pt-9">
            <span className="inline-flex items-center gap-2 text-[9px] font-extrabold uppercase tracking-[.11em] text-[#ECFFF7]/90 sm:text-[11px]">
              <i className="block h-1.5 w-1.5 rounded-full bg-[#F87171] shadow-[0_0_0_5px_rgba(248,113,113,.12)]" aria-hidden />
              Đang diễn ra
            </span>
            <h1 className="mt-2.5 text-[28px] font-extrabold leading-[1.05] tracking-[-.035em] text-white sm:mt-4 sm:text-[44px] lg:text-[52px]">
              {scenario.title}
            </h1>
            <p className="mt-2 max-w-[340px] text-[10.5px] leading-relaxed text-[#F0FDF4]/85 sm:mt-2.5 sm:text-[15px]">
              {scenario.subtitle}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5 sm:mt-4 sm:gap-2">
              <span className="rounded-full border border-[#A7F3D0]/30 bg-[#ECFDF5]/15 px-2 py-1 text-[8.5px] font-extrabold text-[#F0FDF4] sm:px-2.5 sm:py-1.5 sm:text-[10.5px]">
                CEFR {level}
              </span>
              <span className="rounded-full border border-white/20 bg-white/10 px-2 py-1 text-[8.5px] font-extrabold text-[#F0FDF4] sm:px-2.5 sm:py-1.5 sm:text-[10.5px]">
                {scenario.category}
              </span>
            </div>
          </div>

          <EnglaVoxCoreMascot
            pose="headset"
            height={206}
            motion="float"
            className="pointer-events-none absolute -right-3 bottom-0 z-[1] sm:hidden"
          />
          <EnglaVoxCoreMascot
            pose="headset"
            height={focusMode ? 430 : 330}
            motion="float"
            className="pointer-events-none absolute bottom-2 right-4 z-[1] hidden lg:block"
          />

          {listening && (
            <div
              className={`absolute bottom-5 left-5 z-10 hidden rounded-[18px] border border-[#A7F3D0]/25 bg-[linear-gradient(180deg,rgba(2,27,19,.75),rgba(2,19,14,.88))] p-3.5 shadow-[0_18px_40px_-24px_rgba(0,0,0,.65)] backdrop-blur-md sm:p-4 lg:block ${
                focusMode ? "w-[min(520px,calc(100%-40px))]" : "w-[min(390px,calc(100%-32px))]"
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="flex items-center gap-2 text-[9.5px] font-extrabold uppercase tracking-[.11em] text-[#B7F7D9]">
                <span className="wavebar -ml-1 origin-left scale-75 text-[#A7F3D0]" aria-hidden>
                  <i /><i /><i /><i /><i />
                </span>
                {voiceWaiting ? "Đang chờ bạn nói tiếp" : "Bạn đang nói"}
                <span className="ml-auto rounded-full border border-[#A7F3D0]/20 px-1.5 py-1 text-[7.5px] tracking-[.08em] text-[#D1FBEA]">
                  Live transcript
                </span>
              </div>
              <p className="mt-1.5 text-[14px] font-bold leading-relaxed text-[#F3FFF9] sm:text-[15px]">
                “{liveText}”
                <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-[#6EE7B7] align-[-2px]" aria-hidden />
              </p>
              {voiceWaiting && (
                <div className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/10" aria-hidden>
                  <i
                    key={voiceWaitKey}
                    className="voice-wait-bar block h-full w-full rounded-full bg-[#6EE7B7]"
                    style={{ animationDuration: `${ROLEPLAY_VOICE_GRACE_MS}ms` }}
                  />
                </div>
              )}
              <p className="mt-1 text-[9.5px] text-[#D5F2E2]/65">
                {autoSend
                  ? "Chờ 1,5s không có chữ mới rồi tự gửi · nhấn “Gửi ngay” để gửi luôn"
                  : "Nói xong sẽ đưa vào ô nhập để bạn kiểm tra"}
              </p>
            </div>
          )}

          <div
            className={`absolute bottom-4 left-5 z-10 flex items-center gap-3 sm:bottom-7 sm:left-9 sm:gap-3.5 ${
              listening ? "lg:hidden" : ""
            }`}
          >
            <span className="wavebar -ml-1 origin-left scale-75 text-[#B9F8DA] sm:scale-90" aria-hidden>
              <i /><i /><i /><i /><i />
            </span>
            <span>
              <b className="block text-[10.5px] font-extrabold text-[#F4FFF9] sm:text-[12.5px]">{status.title}</b>
              <span className="mt-0.5 block text-[8.5px] text-[#E0F8EB]/65 sm:text-[11px]">{status.hint}</span>
            </span>
          </div>
        </section>

        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:h-full lg:min-h-0 lg:flex-none">
          {cameraError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[16px] border border-[#FED7AA]/25 bg-[#F97316]/10 px-3 py-2.5 text-[10.5px] leading-relaxed text-[#FFE8D5]"
            >
              <AlertTriangleIcon size={14} className="mt-0.5 shrink-0" />
              <span className="flex-1">{cameraError}</span>
              <button
                type="button"
                onClick={camera.toggle}
                className="shrink-0 font-extrabold text-[#FED7AA] underline"
              >
                Thử lại
              </button>
            </div>
          )}

          {(cameraOn || cameraRequesting) && (
            <div className="relative h-[110px] shrink-0 overflow-hidden rounded-[23px] border border-[#A7F3D0]/25 bg-[#10231C] shadow-[0_20px_40px_-24px_rgba(0,0,0,.8)] sm:h-[150px] lg:h-[190px]">
              {cameraOn ? (
                <video
                  ref={camera.videoRef}
                  className={`h-full w-full object-cover ${camera.facingMode === "user" ? "-scale-x-100" : ""}`}
                  autoPlay
                  muted
                  playsInline
                  aria-label="Camera của bạn"
                />
              ) : (
                <div className="grid h-full place-items-center text-[11px] text-[#B7D4C7]">
                  Đang xin quyền camera…
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-start justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-[#03110D]/70 px-2 py-1 text-[8.5px] font-bold text-[#D9F2E6] backdrop-blur-sm">
                  <LockIcon size={10} /> Chỉ trên thiết bị
                </span>
                <span className="pointer-events-auto flex gap-1.5">
                  {cameraOn && (
                    <button
                      type="button"
                      onClick={camera.switchCamera}
                      aria-label="Đổi camera"
                      title="Đổi camera"
                      className="grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-[#03110D]/70 text-[#EBF8F1] backdrop-blur-sm hover:bg-[#03110D]/90"
                    >
                      <SwitchCameraIcon size={13} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={camera.stop}
                    aria-label="Tắt camera"
                    title="Tắt camera"
                    className="grid h-6 w-6 place-items-center rounded-full border border-white/10 bg-[#03110D]/70 text-[#EBF8F1] backdrop-blur-sm hover:bg-[#03110D]/90"
                  >
                    <span aria-hidden className="text-[15px] leading-none">×</span>
                  </button>
                </span>
              </div>
              <div className="pointer-events-none absolute inset-x-4 bottom-3 z-10 flex items-center justify-between gap-2">
                <b className="text-[10.5px] font-extrabold text-[#F4FFF8]">
                  <i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#34D399] align-[1px]" aria-hidden /> Bạn
                </b>
                <span className="text-[9px] text-[#EAF8F0]/75">Camera trước</span>
              </div>
            </div>
          )}

          <section
            className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] border border-white/10 bg-[linear-gradient(180deg,rgba(8,31,24,.88),rgba(4,21,16,.83))] shadow-[0_24px_50px_-30px_rgba(0,0,0,.7)] backdrop-blur-[16px]"
            aria-label="Transcript"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.075] px-5 pb-3.5 pt-4">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#9EBFAF]">
                  Transcript
                </div>
                <b className="mt-0.5 block text-[14px] font-extrabold text-[#F1FFF7]">Cuộc hội thoại</b>
                <small className="mt-0.5 block text-[10.5px] text-[#8EAA9C]">
                  EnglaVox trả lời tiếng Anh · bạn có thể nói hoặc gõ
                </small>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#A7F3D0]/20 bg-[#10B981]/10 px-2 py-1 text-[9px] font-extrabold uppercase tracking-[.08em] text-[#A7F3D0]">
                <i className="block h-1.5 w-1.5 rounded-full bg-[#34D399]" aria-hidden /> Live
              </span>
            </div>

            <div
              className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 pb-2 pt-3"
              role="log"
              aria-live="polite"
            >
              {hiddenCount > 0 && (
                <div className="flex justify-center pb-1">
                  <button
                    type="button"
                    onClick={() =>
                      setHiddenCount((count) => Math.max(0, count - ROLEPLAY_TRANSCRIPT_PAGE_SIZE))
                    }
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[10.5px] font-bold text-[#BFE9D3] hover:bg-white/10 sm:min-h-0"
                  >
                    Xem tin nhắn cũ hơn
                  </button>
                </div>
              )}
              {visibleMessages.map((message, index) =>
                message.role === "assistant" ? (
                  <div key={hiddenCount + index} className="flex items-start gap-2">
                    <span className="mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center overflow-hidden rounded-[9px] border border-[#A7F3D0]/25 bg-[#059669]">
                      <Image src="/brand/logo.png" alt="EnglaVox" width={26} height={26} className="h-full w-full object-cover" />
                    </span>
                    <p className="max-w-[84%] rounded-[15px] rounded-tl-[5px] border border-white/[0.075] bg-white/[0.055] px-3 py-2 text-[11.5px] leading-relaxed text-[#EAF8F0] sm:text-[12px]">
                      {message.content}
                    </p>
                  </div>
                ) : (
                  <div key={hiddenCount + index} className="flex items-start justify-end gap-2">
                    <p className="max-w-[84%] rounded-[15px] rounded-tr-[5px] border border-[#6EE7B7]/20 bg-[#10B981]/15 px-3 py-2 text-[11.5px] leading-relaxed text-[#D7FCEB] sm:text-[12px]">
                      {message.content}
                    </p>
                    <span className="mt-0.5 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[9px] border border-white/10 bg-white/[0.07] text-[9px] font-extrabold text-[#B8CDBF]">
                      You
                    </span>
                  </div>
                )
              )}
              {sending && (
                <div className="flex items-center gap-2 text-[10.5px] text-[#9DB8AA]">
                  <EnglaVoxCoreMascot pose="headset" height={32} motion="float" />
                  EnglaVox đang soạn câu trả lời…
                </div>
              )}
              <div ref={transcriptEndRef} />
            </div>

            {voiceMsg && (
              <p
                role="alert"
                className="mx-4 mb-2 flex items-start gap-2 rounded-[12px] border border-[#FED7AA]/20 bg-[#F97316]/10 px-2.5 py-2 text-[10px] leading-relaxed text-[#FFD9B7]"
              >
                <AlertTriangleIcon size={13} className="mt-0.5 shrink-0" /> {voiceMsg}
              </p>
            )}

            {voiceDraftNotice && (
              <p
                role="status"
                className="mx-4 mb-2 flex items-start gap-2 rounded-[12px] border border-[#A7F3D0]/20 bg-[#10B981]/10 px-2.5 py-2 text-[10px] leading-relaxed text-[#C9FBE5]"
              >
                <CheckIcon size={13} className="mt-0.5 shrink-0" /> Đã nghe xong. Kiểm tra lại câu rồi bấm Gửi.
              </p>
            )}

            {listening && (
              <div
                className="mx-4 mb-2 rounded-[14px] border border-dashed border-[#A7F3D0]/25 bg-[linear-gradient(180deg,rgba(16,185,129,.1),rgba(16,185,129,.035))] px-3 py-2.5 lg:hidden"
                role="status"
                aria-live="polite"
              >
                <div className="flex items-center gap-2 text-[8px] font-extrabold uppercase tracking-[.11em] text-[#A7F3D0]">
                  <i className="block h-1.5 w-1.5 animate-pulse rounded-full bg-[#34D399]" aria-hidden />
                  {voiceWaiting ? "Đang chờ bạn nói tiếp" : "Bạn đang nói"}
                  <span className="ml-auto rounded-full border border-[#A7F3D0]/20 px-1.5 py-1 tracking-[.08em] text-[#C9FBE5]">
                    Live transcript
                  </span>
                </div>
                <p className="mt-1 text-[10.5px] font-semibold leading-relaxed text-[#E8FFF4]">
                  “{liveText}”
                  <span className="ml-0.5 inline-block h-3 w-0.5 animate-pulse bg-[#6EE7B7] align-[-2px]" aria-hidden />
                </p>
                {voiceWaiting && (
                  <div className="mt-1.5 h-[2px] overflow-hidden rounded-full bg-white/10" aria-hidden>
                    <i
                      key={voiceWaitKey}
                      className="voice-wait-bar block h-full w-full rounded-full bg-[#6EE7B7]"
                      style={{ animationDuration: `${ROLEPLAY_VOICE_GRACE_MS}ms` }}
                    />
                  </div>
                )}
              </div>
            )}

            {!quotaExhausted && !speechSupported && (
              <p className="mx-4 mb-2 text-[10px] leading-relaxed text-[#9DB8AA]">
                Trình duyệt này không hỗ trợ nhận diện giọng nói — bạn vẫn có thể nhập câu trả lời.
              </p>
            )}

            {!quotaExhausted && (
              <div className="border-t border-white/[0.065] px-4 pb-3 pt-2.5">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="min-w-0">
                    <span className="block text-[10px] font-extrabold text-[#D4EBDD]">
                      Tự động gửi khi hết câu
                    </span>
                    <span className="mt-0.5 block text-[8.5px] leading-snug text-[#8CA99B]">
                      {autoSend ? "Nói xong 1,5s thì gửi" : "Nói xong sẽ đưa vào ô nhập"}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded-full border border-white/10 px-1.5 py-0.5 text-[8px] font-bold text-[#9BB8AA]">
                      1,5s
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoSend}
                      aria-label="Tự động gửi khi hết câu"
                      title={autoSend ? "Đang bật: tự gửi sau 1,5s" : "Đang tắt: đưa câu vào ô nhập"}
                      onClick={() => onToggleAutoSend(!autoSend)}
                      disabled={sending}
                      className="inline-flex items-center gap-1.5 border-0 bg-transparent p-0 text-[8.5px] font-bold text-[#CBE4D7] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span
                        className={`relative block h-[18px] w-[32px] rounded-full transition-colors ${
                          autoSend ? "bg-[#10B981]" : "bg-white/15"
                        }`}
                        aria-hidden
                      >
                        <span
                          className={`absolute top-[2px] block h-[14px] w-[14px] rounded-full bg-[#F4FFF9] transition-all ${
                            autoSend ? "left-[16px]" : "left-[2px]"
                          }`}
                        />
                      </span>
                      {autoSend ? "Bật" : "Tắt"}
                    </button>
                  </span>
                </div>
                <div
                  className={`mb-2 flex flex-wrap gap-1.5 ${
                    listening || voiceDraftNotice
                      ? "hidden"
                      : cameraOn || cameraRequesting
                        ? "hidden lg:flex"
                        : ""
                  }`}
                >
                  <span className="mr-1 text-[9px] font-extrabold uppercase tracking-[.1em] text-[#8FAEA0]">
                    Gợi ý
                  </span>
                  {scenario.hints.map((hint) => (
                    <button
                      key={hint}
                      type="button"
                      onClick={() => onQuickReply(hint)}
                      disabled={sending}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[9px] font-semibold text-[#C7DED2] hover:bg-white/10 disabled:opacity-50"
                    >
                      {hint}
                    </button>
                  ))}
                </div>
                <form onSubmit={onSend} className="flex gap-1.5">
                  <label htmlFor="roleplay-draft" className="sr-only">
                    Câu trả lời của bạn
                  </label>
                  <input
                    id="roleplay-draft"
                    value={draft}
                    onChange={(event) => onDraftChange(event.target.value)}
                    placeholder={scenario.placeholder}
                    autoComplete="off"
                    disabled={sending}
                    className="min-w-0 flex-1 rounded-[13px] border border-white/10 bg-white/[0.045] px-3 py-2.5 text-[11px] text-[#F1FFF7] placeholder:text-[#95AFA3] disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    aria-label="Gửi câu trả lời"
                    title="Gửi câu trả lời"
                    className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[13px] border border-[#A7F3D0]/15 bg-[#10B981]/20 text-[#A7F3D0] hover:bg-[#10B981]/30 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SendIcon size={16} />
                  </button>
                </form>
              </div>
            )}

            {quotaExhausted && <div className="px-4 pb-4">{quotaNotice}</div>}
          </section>
        </div>
      </main>

      <div
        className="absolute bottom-3 left-3 right-3 z-30 flex h-[72px] items-center justify-between gap-1 rounded-[25px] bg-[rgba(3,17,13,.92)] px-3 shadow-[0_24px_50px_-20px_rgba(0,0,0,.72)] backdrop-blur-xl sm:bottom-[18px] sm:left-1/2 sm:right-auto sm:h-[74px] sm:-translate-x-1/2 sm:justify-start sm:gap-3 sm:px-4"
        aria-label="Điều khiển cuộc gọi"
      >
        <button
          type="button"
          onClick={onVoice}
          disabled={voiceDisabled}
          aria-label={listening ? "Gửi câu trả lời ngay" : "Nói"}
          aria-pressed={listening}
          title={listening ? "Gửi câu trả lời ngay" : speechSupported ? "Bắt đầu nói" : "Trình duyệt không hỗ trợ nhận diện giọng nói"}
          className="grid min-w-[48px] place-items-center border-0 bg-transparent p-0 text-[#D7ECE1] disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[58px]"
        >
          <span className="relative">
            {listening && (
              <span className="absolute -inset-1.5 animate-pulse rounded-full border-2 border-[#34D399]/45" aria-hidden />
            )}
            <span
              className={`relative grid h-[44px] w-[44px] place-items-center rounded-full border border-[#A7F3D0]/25 bg-gradient-to-br from-[#10B981] to-[#059669] text-[#F5FFF9] shadow-[0_10px_22px_-10px_rgba(16,185,129,.65)] sm:h-[50px] sm:w-[50px]`}
            >
              {listening ? <ArrowUpIcon size={18} /> : <MicIcon size={18} />}
            </span>
          </span>
        </button>

        <button
          type="button"
          onClick={camera.toggle}
          aria-pressed={cameraOn}
          aria-label={cameraOn ? "Tắt camera" : cameraRequesting ? "Đang bật camera" : "Bật camera"}
          title={cameraOn ? "Tắt camera" : "Bật camera"}
          className="grid min-w-[48px] place-items-center border-0 bg-transparent p-0 text-[#D7ECE1] sm:min-w-[58px]"
        >
          <span className={iconButton}>
            <CameraIcon size={18} />
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-pressed={muted}
          aria-label={muted ? "Bật âm thanh AI" : "Tắt âm thanh AI"}
          title={muted ? "Bật âm thanh AI" : "Tắt âm thanh AI"}
          className="grid min-w-[48px] place-items-center border-0 bg-transparent p-0 text-[#D7ECE1] sm:min-w-[58px]"
        >
          <span className={iconButton}>{muted ? <VolumeXIcon size={18} /> : <Volume2Icon size={18} />}</span>
        </button>

        <button
          ref={speedButtonRef}
          type="button"
          onClick={() => setSpeedOpen((open) => !open)}
          aria-expanded={speedOpen}
          aria-haspopup="dialog"
          aria-controls="roleplay-speed-panel"
          aria-label={`Tốc độ nói của EnglaVox, hiện ${formatSpeechRate(speechRate)}`}
          title="Tốc độ nói của EnglaVox"
          className="grid min-w-[48px] place-items-center border-0 bg-transparent p-0 text-[#D7ECE1] sm:min-w-[58px]"
        >
          <span className={`${iconButton} text-[10px] font-extrabold sm:text-[10.5px]`}>
            {formatSpeechRate(speechRate)}
          </span>
        </button>

        <i className="mx-0.5 hidden h-[35px] w-px bg-white/10 sm:block" aria-hidden />

        <button
          type="button"
          onClick={onEnd}
          aria-label="Kết thúc cuộc gọi"
          title="Kết thúc cuộc gọi"
          className="grid min-w-[48px] place-items-center border-0 bg-transparent p-0 text-[#D7ECE1] sm:min-w-[58px]"
        >
          <span className="grid h-[42px] w-[42px] place-items-center rounded-full border border-[#FFE4E6]/20 bg-gradient-to-br from-[#FB7185] to-[#E11D48] text-[#FFF5F6] shadow-[0_10px_22px_-12px_rgba(244,63,94,.7)] sm:h-[46px] sm:w-[46px]">
            <CallEndIcon size={18} />
          </span>
        </button>

        {speedOpen && (
          <div
            ref={speedPanelRef}
            id="roleplay-speed-panel"
            role="dialog"
            aria-label="Tốc độ nói của EnglaVox"
            className="fixed inset-x-3 bottom-24 z-[95] rounded-[22px] border border-[#A7F3D0]/20 bg-[linear-gradient(180deg,rgba(8,34,26,.985),rgba(4,20,15,.985))] p-4 shadow-[0_26px_60px_-20px_rgba(0,0,0,.8)] backdrop-blur-xl sm:absolute sm:inset-x-auto sm:bottom-[calc(100%+0.75rem)] sm:right-16 sm:w-[324px] sm:p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <b className="block text-[13px] text-[#F3FFF9]">Tốc độ nói của EnglaVox</b>
                <small className="mt-0.5 block text-[10px] text-[#8BA99B]">Chỉ áp dụng giọng AI</small>
              </div>
              <span className="shrink-0 rounded-full border border-[#A7F3D0]/25 bg-[#10B981]/15 px-2 py-1 text-[11px] font-extrabold text-[#C9FBE5]">
                {formatSpeechRate(speechRate)}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {ROLEPLAY_SPEECH_RATES.map((option) => {
                const selected = option.value === speechRate;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      onSpeechRateChange(option.value);
                      setSpeedOpen(false);
                      speedButtonRef.current?.focus();
                    }}
                    className={`${menuOption} ${
                      selected
                        ? "border-[#A7F3D0]/35 bg-gradient-to-br from-[#10B981] to-[#059669] text-[#F5FFF9] shadow-[0_10px_22px_-14px_rgba(16,185,129,.7)]"
                        : ""
                    }`}
                  >
                    <b className="text-[12px] font-extrabold">{option.label}</b>
                    <small className={`text-[9px] ${selected ? "text-[#F0FDF4]/80" : "text-[#8EA89B]"}`}>
                      {option.caption}
                    </small>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-[9.5px] leading-relaxed text-[#91AC9E]">
              Áp dụng cho câu AI tiếp theo · mic của bạn không đổi
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
