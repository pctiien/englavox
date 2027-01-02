"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ApiPracticeDrill, ApiDrillQuestion, ApiSrsNextIntervals } from "@/features/learner/api";
import { CheckIcon, CloseIcon } from "@/shared/ui/Icons";
import { drillKindLabel, drillTypeChipClass, drillTypeLabel, fullRetryHref } from "../lib/drill";
import { DrillRatingPanel } from "./DrillRatingPanel";

function ContextText({
  context,
  highlight,
}: {
  context: string | null;
  highlight: string | null;
}) {
  if (!context) return null;
  if (!highlight) return <>{context}</>;
  const index = context.toLowerCase().indexOf(highlight.toLowerCase());
  if (index < 0) return <>{context}</>;
  return (
    <>
      {context.slice(0, index)}
      <mark>{context.slice(index, index + highlight.length)}</mark>
      {context.slice(index + highlight.length)}
    </>
  );
}

export function GrammarVocabularyDrill({
  drill,
  onRated,
  compact = false,
  ratingIntervals,
}: {
  drill: ApiPracticeDrill;
  onRated?: () => void;
  compact?: boolean;
  ratingIntervals?: ApiSrsNextIntervals | null;
}) {
  const questions = drill.questions;
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [recallText, setRecallText] = useState("");
  const [correctCount, setCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [rated, setRated] = useState(false);
  const [ratedLocally, setRatedLocally] = useState(false);

  useEffect(() => {
    setIndex(0);
    setSelected(null);
    setChecked(false);
    setRecallText("");
    setCorrectCount(0);
    setCompleted(false);
  }, [drill.mistake_id, drill.set, questions.length]);

  const current: ApiDrillQuestion | undefined = questions[index];
  const isRecall = current?.kind === "free_recall";
  const selfRecall = questions.some((question) => question.kind === "free_recall");
  const canCheck = isRecall ? recallText.trim().length > 0 : selected != null;
  const whenRated = () => {
    setRatedLocally(true);
    if (onRated) onRated();
    else setRated(true);
  };
  const steps =
    drill.type === "grammar"
      ? ["1 · Chọn câu đúng", "2 · Chỉ ra lỗi", "3 · Viết lại"]
      : ["1 · Chọn cách diễn đạt", "2 · Dùng trong câu mới", "3 · Tóm tắt"];
  const currentStep = Math.min(index, steps.length - 1);
  const correct = checked && current != null && selected === current.correct_option_id;

  const check = () => {
    if (!current || checked || !canCheck) return;
    setChecked(true);
    if (isRecall) {
      setCorrectCount((count) => count + 1);
    } else if (selected === current.correct_option_id) {
      setCorrectCount((count) => count + 1);
    }
  };

  const next = () => {
    if (!current) return;
    if (index + 1 >= questions.length) {
      setCompleted(true);
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
    setRecallText("");
    setChecked(false);
  };

  if (rated || ratedLocally) {
    return (
      <div className="rounded-card border border-line bg-surface p-6 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
          <CheckIcon size={26} />
        </span>
        <h2 className="mt-3 text-lg font-extrabold text-ink">Đã ghi nhận lần ôn</h2>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
          Thẻ sẽ quay lại theo lịch FSRS bạn vừa chọn. Bạn có thể tiếp tục luyện lỗi khác trong
          Sổ lỗi hoặc ôn lại trong Flashcard.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link href="/flashcard" className="btn btn-primary">
            Mở Flashcard
          </Link>
          <Link href="/mistakes" className="btn btn-outline">
            Về Sổ lỗi
          </Link>
        </div>
      </div>
    );
  }

  if (completed || !current) {
    return (
      <div className={compact ? "" : "drill-grid"}>
        <section className="drill-card drill-complete rounded-card border border-line bg-surface">
          <span className="trophy">
            <CheckIcon size={30} />
          </span>
          <h2>Đã xong bộ {drill.set}</h2>
          <p>
            {selfRecall ? "Bạn đã hoàn thành" : "Bạn làm đúng"} {correctCount}/{questions.length} câu.
            Một lượt luyện là tín hiệu, chưa phải kết luận — lỗi vẫn nằm trong lịch ôn để củng cố.
          </p>
          <div className="drill-next" style={{ justifyContent: "center" }}>
            {drill.next_set && (
              <Link
                href={`/practice?drill=${encodeURIComponent(drill.mistake_id)}&set=${drill.next_set}`}
                className="btn btn-primary btn-lg"
              >
                {drill.next_set === "B" ? "Luyện bộ B (câu khác)" : "Quay lại bộ A"}
              </Link>
            )}
            <Link href="/mistakes" className="btn btn-outline btn-lg">
              Về Sổ lỗi
            </Link>
            <Link href="/flashcard" className="btn btn-outline btn-lg">
              Mở Flashcard
            </Link>
          </div>
          <DrillRatingPanel
            mistakeId={drill.mistake_id}
            intervals={ratingIntervals}
            onRated={whenRated}
          />
        </section>
        {!compact && (
        <aside className="drill-side rounded-card border border-line bg-surface p-5">
          <h3 className="text-[17px] font-extrabold text-ink">Kết quả ngắn</h3>
          <div className="mt-3 flex items-center justify-between border-b border-dashed border-line py-2.5 text-sm">
            <span className="text-muted">Đúng ngay lần đầu</span>
            <b className="text-ink">{correctCount} câu</b>
          </div>
          <div className="mt-2 flex items-center justify-between border-b border-line pb-2.5 text-sm">
            <span className="text-muted">Cần ôn lại</span>
            <b className="text-ink">{questions.length - correctCount} câu</b>
          </div>
          <div className="note mt-3">
            Lần luyện lại dùng bộ câu khác; câu đã làm không quay lại ngay trong cùng bộ.
          </div>
          <div className="mt-3">
            <Link href={fullRetryHref(drill)} className="btn btn-outline w-full">
              Luyện lại cả câu (dùng 1 lượt chấm)
            </Link>
          </div>
        </aside>
        )}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {steps.map((step, stepIndex) => (
          <span key={step} className="inline-flex items-center gap-2">
            {stepIndex > 0 && <span className="h-px w-5 bg-line" aria-hidden="true" />}
            <span
              className={`text-[11px] font-extrabold ${
                stepIndex === currentStep
                  ? "text-ink"
                  : stepIndex < currentStep
                    ? "text-brand-deep"
                    : "text-muted"
              }`}
            >
              {step}
            </span>
          </span>
        ))}
      </div>

      <div className={compact ? "" : "drill-grid"}>
        <section className="drill-card rounded-card border border-line bg-surface">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${drillTypeChipClass(drill.type)}`}>
              {drillTypeLabel(drill.type)}
            </span>
            <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted">
              Bộ {drill.set} · câu {index + 1}/{questions.length}
            </span>
            <span className="ml-auto rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10.5px] font-bold text-muted">
              {drillKindLabel(current.kind)}
            </span>
          </div>

          <h2 className="drill-title">{current.prompt}</h2>
          {current.context && (
            <div className="drill-context">
              <div className="k">Ngữ cảnh</div>
              <div className="v">
                <ContextText context={current.context} highlight={current.highlight} />
              </div>
            </div>
          )}

          {!isRecall && (
          <div className="drill-options" role="group" aria-label={current.prompt}>
            {current.options.map((option, optionIndex) => {
              const isSelected = selected === option.id;
              const isCorrect = checked && option.id === current.correct_option_id;
              const isWrong = checked && isSelected && option.id !== current.correct_option_id;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={checked}
                  aria-pressed={isSelected}
                  onClick={() => setSelected(option.id)}
                  className={`drill-option ${isSelected && !checked ? "selected" : ""} ${
                    isCorrect ? "correct" : isWrong ? "wrong" : ""
                  }`}
                >
                  <span className="letter">{String.fromCharCode(65 + optionIndex)}</span>
                  <span>{option.text}</span>
                  {isCorrect && (
                    <span className="mark">
                      <CheckIcon size={15} />
                    </span>
                  )}
                  {isWrong && (
                    <span className="mark">
                      <CloseIcon size={15} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          )}

          {isRecall && (
            <div className="mt-4">
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-xs leading-relaxed text-muted">
                <span className="shrink-0 font-extrabold text-ink">Gợi ý:</span>
                <span>
                  {current.highlight ? (
                    <>
                      viết lại cụm “<b className="text-ink">{current.highlight}</b>” tự nhiên hơn để
                      điền vào chỗ trống. Cần điền cả cụm, không phải một từ.
                    </>
                  ) : (
                    "viết một cụm tự nhiên hơn để điền vào chỗ trống. Cần điền cả cụm, không phải một từ."
                  )}
                </span>
              </div>
              <div className="text-[10.5px] font-extrabold uppercase tracking-[.09em] text-muted">
                Cụm tự nhiên hơn của bạn
              </div>
              <input
                value={recallText}
                onChange={(event) => setRecallText(event.target.value)}
                disabled={checked}
                placeholder={current.placeholder ?? "Viết cụm bạn muốn dùng…"}
                className="mt-1.5 w-full rounded-xl border border-brand bg-surface px-3.5 py-3 text-sm font-bold text-ink outline-none disabled:cursor-not-allowed disabled:border-line disabled:bg-surface-2"
              />
              {!checked && (
                <button
                  type="button"
                  onClick={check}
                  disabled={!canCheck}
                  className="btn btn-primary mt-3"
                >
                  Đối chiếu
                </button>
              )}
              {checked && (
                <>
                  <div className="answer-compare mt-3 grid gap-2">
                    <div className="answer-row correct flex items-start gap-2.5 rounded-xl border border-brand/40 bg-brand-soft px-3 py-2.5 text-[13px]">
                      <span className="min-w-[82px] text-[11px] font-bold text-muted">Bạn viết</span>
                      <span className="font-extrabold text-brand-deep">{recallText}</span>
                    </div>
                    <div className="answer-row flex items-start gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px]">
                      <span className="min-w-[82px] text-[11px] font-bold text-muted">Gợi ý</span>
                      <span className="font-extrabold text-ink">{current.answer}</span>
                    </div>
                  </div>
                  <div className="drill-feedback mt-3" role="status">
                    <b>Vì sao?</b>
                    <p>{current.explanation}</p>
                  </div>
                </>
              )}
            </div>
          )}

          {checked && !isRecall && (
            <div className={`drill-feedback ${correct ? "" : "warn"}`} role="status" aria-live="polite">
              <b>{correct ? "Chính xác!" : "Chưa đúng."}</b>
              <p>{current.explanation}</p>
            </div>
          )}

          <div className="drill-next">
            {!checked && !isRecall ? (
              <button
                type="button"
                onClick={check}
                disabled={!canCheck}
                className="btn btn-primary"
              >
                Kiểm tra
              </button>
            ) : checked ? (
              <button type="button" onClick={next} className="btn btn-primary">
                {index + 1 >= questions.length ? "Xem kết quả" : "Câu tiếp theo"}
              </button>
            ) : null}
            <Link href="/mistakes" className="btn btn-outline">
              Về Sổ lỗi
            </Link>
          </div>
          <DrillRatingPanel
            mistakeId={drill.mistake_id}
            intervals={ratingIntervals}
            onRated={whenRated}
          />
        </section>

        {!compact && (
        <aside className="drill-side rounded-card border border-line bg-surface p-5">
          <h3 className="text-[17px] font-extrabold text-ink">Bộ câu hiện tại</h3>
          <div className="drill-progress">
            {questions.map((question, questionIndex) => (
              <span
                key={question.id}
                className={`drill-dot ${
                  questionIndex < index || (questionIndex === index && checked)
                    ? "done"
                    : questionIndex === index
                      ? "current"
                      : ""
                }`}
              />
            ))}
          </div>
          <p className="drill-sub">
            <b>Bộ {drill.set} · {questions.length} câu.</b>{" "}
            {drill.next_set
              ? `Lần luyện lại dùng bộ ${drill.next_set} với câu và ngữ cảnh khác.`
              : "Bộ này chưa có bộ câu kế tiếp."}
          </p>
          <div className="note mt-3">
            Mỗi lần luyện lại phải là bộ câu khác — không lặp lại câu vừa làm.
          </div>
          <div className="note mt-2">
            Không tạo bài Speaking mới; kết quả lần chấm gốc giữ nguyên.
          </div>
          <div className="mt-3">
            <Link href={fullRetryHref(drill)} className="btn btn-outline w-full">
              Luyện lại cả câu (dùng 1 lượt chấm)
            </Link>
          </div>
        </aside>
        )}
      </div>
    </div>
  );
}
