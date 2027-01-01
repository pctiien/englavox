"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ApiError } from "@/shared/api/client";
import { getStatus, submitAudio } from "@/features/speaking/api";
import { useAuth } from "@/features/auth";
import type { JobStatus, SubmissionStatus, SubmissionResult } from "@/shared/types";
import {
  questionsForMode,
  saveMockSession,
  type MockSession,
  type MockQuestion,
} from "@/features/mock/lib/mock";
import { Card, WaveBars } from "@/shared/ui/ui";
import { Recorder } from "@/features/speaking/components/Recorder";
import { EyeIcon, PlayIcon, CloseIcon, CheckIcon } from "@/shared/ui/Icons";
import { BandRing, CriterionChip } from "@/shared/ui/ui";

type Phase = "prep" | "ready" | "recording" | "grading" | "summary";

function speak(text: string, lang = "en-US") {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  window.speechSynthesis.speak(u);
}

export default function MockRunPage() {
  const params = useSearchParams();
  const router = useRouter();
  const { account } = useAuth();
  const mode = params.get("mode") ?? "part1";
  const countParam = Number(params.get("count")) || undefined;
  const handsFree = params.get("handsFree") === "true";
  const secondsParam = Number(params.get("seconds")) || 40;
  const voice = params.get("voice") ?? "en-US";
  const questions = useMemo<MockQuestion[]>(() => questionsForMode(mode, countParam), [mode, countParam]);
  const planMax = account?.quota.max_duration_seconds ?? 65;
  // Per-question limit from the config modal, clamped to the plan's max duration.
  const maxSeconds = Math.min(secondsParam, planMax);

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [prepLeft, setPrepLeft] = useState(0);
  const [showQuestion, setShowQuestion] = useState(false);
  const [status, setStatus] = useState<SubmissionStatus | null>(null);
  const [result, setResult] = useState<SubmissionResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<
    { question: string; part: string; jobId: string | null; result: SubmissionResult | null }[]
  >([]);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionId = useRef<string>(crypto.randomUUID());

  const current = questions[index];
  const isLast = index >= questions.length - 1;

  const stopPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  // Part 2: 60-second preparation countdown before recording starts.
  useEffect(() => {
    if (phase !== "prep") return;
    if (prepLeft <= 0) {
      setPhase("ready");
      return;
    }
    const t = setTimeout(() => setPrepLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, prepLeft]);

  // Enter prep whenever the current question is a Part 2 cue card (and not yet recording).
  useEffect(() => {
    if (current?.part === "Part 2" && phase === "ready") {
      setPrepLeft(60);
      setPhase("prep");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const finishOrNext = useCallback(
    (res: SubmissionResult | null, jobId: string | null) => {
      const next = [
        ...answers,
        {
          question: current.question,
          part: current.part,
          jobId,
          result: res,
        },
      ];
      setAnswers(next);
      if (isLast) {
        const session: MockSession = {
          id: sessionId.current,
          mode,
          createdAt: Date.now(),
          questions,
          answers: next.map((a) => ({ question: a.question, part: a.part, jobId: a.jobId })),
          status: "completed",
        };
        saveMockSession(session);
        router.push(`/mock/result/${session.id}`);
      } else {
        setIndex((i) => i + 1);
        setPhase("ready");
        setResult(null);
        setStatus(null);
        setShowQuestion(false);
        setError(null);
      }
    },
    [answers, current, isLast, mode, questions, router]
  );

  const startPolling = useCallback(
    (jobId: string) => {
      stopPolling();
      pollRef.current = setInterval(async () => {
        try {
          const s: JobStatus = await getStatus(jobId);
          setStatus(s.status);
          if (s.status === "COMPLETED") {
            stopPolling();
            setResult(s.result);
            setPhase("summary");
          } else if (s.status === "FAILED") {
            stopPolling();
            setError(s.error ?? "Chấm bài thất bại.");
            setPhase("ready");
          }
        } catch {
          /* transient */
        }
      }, 2000);
    },
    [stopPolling]
  );

  const onComplete = useCallback(
    async (blob: Blob, filename: string) => {
      setError(null);
      setPhase("grading");
      try {
        const res = await submitAudio({
          audio: blob,
          filename,
          ieltsPart: current.part,
          question: current.question,
        });
        startPolling(res.job_id);
      } catch (e) {
        if (e instanceof ApiError) {
          setError(e.status === 402 ? "Bạn đã hết lượt chấm. Vui lòng nâng cấp gói." : e.message);
        } else {
          setError("Gửi bài thất bại.");
        }
        setPhase("ready");
      }
    },
    [current, startPolling]
  );

  if (!current) {
    return (
      <div className="max-w-3xl">
        <p className="text-sm text-muted">Không tìm thấy bộ câu hỏi.</p>
        <Link href="/mock" className="text-brand-deep font-semibold">← Quay lại</Link>
      </div>
    );
  }

  const mm = Math.floor(maxSeconds / 60);
  const ss = String(maxSeconds % 60).padStart(2, "0");

  return (
    <div className="max-w-3xl">
      {/* header */}
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={() => {
            stopPolling();
            router.push("/mock");
          }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted"
        >
          <CloseIcon size={16} /> {current.part}
        </button>
        <span className="text-xs text-muted">
          Câu {index + 1}/{questions.length}
        </span>
      </div>
      <div className="h-2 rounded-full bg-brand-soft overflow-hidden mb-5">
        <div
          className="h-full bg-brand rounded-full transition-all"
          style={{
            width: `${Math.max(6, ((index + (phase === "summary" ? 1 : 0)) / questions.length) * 100)}%`,
          }}
        />
      </div>

      {/* question + hide text */}
      <Card className="p-4 mb-4">
        {showQuestion ? (
          <div>
            <div className="text-xs text-muted mb-1">{current.part} · {current.part === "Part 2" ? "Cue card" : "Câu hỏi"}</div>
            <p className="text-[17px] font-semibold">{current.question}</p>
          </div>
        ) : (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">Chữ câu hỏi đang ẩn.</p>
            <button
              type="button"
              onClick={() => setShowQuestion(true)}
              className="rounded-lg bg-brand-soft text-brand-deep px-3 py-1.5 text-sm font-semibold inline-flex items-center gap-1.5"
            >
              <EyeIcon size={14} /> Hiện chữ
            </button>
          </div>
        )}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => speak(current.question, voice)}
            className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold inline-flex items-center gap-1.5"
          >
            <PlayIcon size={14} /> Nghe câu hỏi
          </button>
          {current.part === "Part 2" && (
            <span className="text-xs text-muted self-center">1 phút chuẩn bị · 2 phút nói</span>
          )}
        </div>
      </Card>

      {/* answer area */}
      {phase === "prep" && (
        <Card className="p-6 text-center">
          <p className="text-sm text-muted mb-1">Chuẩn bị · Part 2</p>
          <div className="text-4xl font-extrabold tabular">
            {Math.floor(prepLeft / 60)}:{String(prepLeft % 60).padStart(2, "0")}
          </div>
          <p className="text-xs text-muted mt-2">
            Đọc cue card rồi chuẩn bị ý. Sau khi hết giờ sẽ bắt đầu ghi âm.
          </p>
          <button
            type="button"
            onClick={() => setPhase("ready")}
            className="mt-4 rounded-xl border border-line px-4 py-2 text-sm font-semibold"
          >
            Bắt đầu nói ngay
          </button>
        </Card>
      )}

      {phase === "ready" && (
        <>
          {error && <p className="text-sm text-danger mb-3">{error}</p>}
          <Card className="p-5 text-center">
            <p className="text-sm text-muted mb-3">Tối đa {mm}:{ss}</p>
            <div className="flex justify-center">
              <WaveBars />
            </div>
            <div className="mt-4">
              <Recorder maxSeconds={maxSeconds} handsFree={handsFree} onComplete={onComplete} />
            </div>
          </Card>
        </>
      )}

      {phase === "grading" && (
        <Card className="p-6 text-center">
          <div className="flex justify-center mb-3">
            <WaveBars />
          </div>
          <p className="font-semibold">Đang chấm bài…</p>
          <p className="text-xs text-muted mt-1">
            {status === "GRADING_LLM" ? "AI đang chấm 4 tiêu chí IELTS" : "Đang xử lý âm thanh"}
          </p>
        </Card>
      )}

      {phase === "summary" && result && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center gap-4">
            <BandRing band={result.grading.scores.overall} size={84} />
            <div className="flex-1 min-w-[200px]">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <CriterionChip label="Trôi chảy" score={result.grading.scores.fluency_coherence} />
                <CriterionChip label="Từ vựng" score={result.grading.scores.lexical_resource} />
                <CriterionChip label="Ngữ pháp" score={result.grading.scores.grammatical_range_accuracy} />
                <CriterionChip label="Phát âm" score={result.grading.scores.pronunciation} />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => finishOrNext(result, null)}
            className="mt-4 w-full rounded-xl bg-brand text-white py-2.5 font-semibold inline-flex items-center justify-center gap-2"
          >
            <CheckIcon size={16} /> {isLast ? "Xem kết quả" : `Tiếp: câu ${index + 2}`}
          </button>
        </Card>
      )}
    </div>
  );
}
