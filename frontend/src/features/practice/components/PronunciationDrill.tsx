"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ApiPracticeDrill, ApiSrsNextIntervals } from "@/features/learner/api";
import { getIpaForText } from "@/features/speaking/api";
import { CheckIcon, MicIcon } from "@/shared/ui/Icons";
import { drillTypeChipClass, drillTypeLabel, fullRetryHref } from "../lib/drill";
import { DrillRatingPanel } from "./DrillRatingPanel";
import { PronunciationWordCheck } from "./PronunciationWordCheck";
import { ShadowingAttempt } from "./ShadowingAttempt";

const STEP_LABELS = ["1 · Đọc từ", "2 · Shadowing ngắn", "3 · Shadowing dài"];

export function PronunciationDrill({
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
  const pronunciation = drill.pronunciation;
  const [currentStep, setCurrentStep] = useState(0);
  const [wordChecked, setWordChecked] = useState(false);
  const [rated, setRated] = useState(false);
  const [wordScore, setWordScore] = useState<number | null>(null);
  const [ratedLocally, setRatedLocally] = useState(false);

  useEffect(() => {
    setCurrentStep(0);
    setWordChecked(false);
    setRated(false);
    setWordScore(null);
    setRatedLocally(false);
  }, [drill.mistake_id, drill.set]);

  if (!pronunciation) return null;

  const chunk = pronunciation.chunk;
  const longShadowing = pronunciation.long_shadowing;
  const chunkIpaQuery = useQuery({
    queryKey: ["drill-ipa", chunk],
    queryFn: async () => (await getIpaForText(chunk ?? "")).ipa,
    enabled: Boolean(chunk),
    staleTime: 10 * 60 * 1000,
  });
  const chunkIpa = chunkIpaQuery.data || null;

  const stepDone = (index: number) => (index === 0 && wordChecked) || currentStep > index;
  const stepCurrent = (index: number) => currentStep === index;
  const whenRated = () => {
    setRatedLocally(true);
    if (onRated) onRated();
    else setRated(true);
  };

  const ladder = (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {STEP_LABELS.map((label, index) => {
        const done = stepDone(index);
        const current = stepCurrent(index);
        return (
          <div
            key={label}
            className={`rounded-xl border px-2 py-2.5 text-center ${
              done
                ? "border-brand bg-brand-soft text-brand-deep"
                : current
                  ? "border-amber bg-amber-soft"
                  : "border-line bg-surface-2 opacity-55"
            }`}
          >
            {done && <CheckIcon size={13} className="mx-auto mb-1" />}
            <b className="block text-[11px] font-extrabold leading-tight">
              {index + 1} · {label.slice(4)}
            </b>
            <small className="mt-1 block text-[9.5px] font-semibold text-muted">
              {done ? "Hoàn thành" : index === 0 ? "Check Pronunciation" : index === 1 ? "2–3 giây" : "10–15 giây"}
            </small>
          </div>
        );
      })}
    </div>
  );

  const stepRow = (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
      {STEP_LABELS.map((label, index) => (
        <span key={label} className="inline-flex items-center gap-2">
          {index > 0 && <span className="h-px w-5 bg-line" aria-hidden="true" />}
          <span
            className={
              stepDone(index)
                ? "text-brand-deep"
                : stepCurrent(index)
                  ? "text-ink"
                  : "text-muted"
            }
          >
            {label}
          </span>
        </span>
      ))}
    </div>
  );

  if (ratedLocally || rated) {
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

  return (
    <div>
      {stepRow}
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-card border border-brand/30 bg-brand-soft/40 p-3.5">
        <span className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-[14px] bg-surface text-brand-deep">
          <MicIcon size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-extrabold uppercase tracking-[.08em] text-brand-deep">
            Đang tập trung vào
          </div>
          <div className="mt-0.5 text-sm font-extrabold text-ink">{drill.title}</div>
          <div className="mt-0.5 text-[11.5px] leading-snug text-muted">
            {pronunciation.issue
              ? `Lỗi của bạn: ${pronunciation.issue}`
              : "Ba bước: đọc từ, nhại cụm ngắn rồi nhại đoạn dài. Bước nào xong mới xanh bước đó."}
          </div>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${drillTypeChipClass(drill.type)}`}>
          {drillTypeLabel(drill.type)}
        </span>
      </div>

      <div className={compact ? "" : "drill-grid"}>
        <section className="drill-card rounded-card border border-line bg-surface">
          {currentStep === 0 && (
            <>
              <div className="drill-step-kicker">Bước 1 · Đọc từ</div>
              <h2 className="drill-title" style={{ fontSize: 22 }}>
                Đọc từ “{pronunciation.word}”
              </h2>
              <p className="drill-sub">
                Nghe mẫu trước, rồi thu âm riêng từ này. Dừng lại để nghe lại trước khi gửi chấm
                hoặc thu lại.
              </p>
              <PronunciationWordCheck
                word={pronunciation.word}
                ipa={pronunciation.ipa}
                onChecked={(result) => {
                  setWordScore(result.result?.score ?? null);
                  setWordChecked(true);
                }}
              />
              {wordChecked && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="btn btn-primary" onClick={() => setCurrentStep(1)}>
                    Tiếp tục bước 2
                  </button>
                </div>
              )}
            </>
          )}

          {currentStep === 1 && (
            <>
              <div className="drill-step-kicker">Bước 2 · Shadowing ngắn</div>
              <h2 className="drill-title" style={{ fontSize: 22 }}>
                Nghe mẫu rồi nhại lại
              </h2>
              <p className="drill-sub">
                Nghe một lần, nhại lại ngay, rồi nghe lại bản nhại của bạn. Mục tiêu là đạt tối
                thiểu 80% số từ; bạn vẫn có thể tiếp tục nếu chưa đạt.
              </p>
              {chunk ? (
                <ShadowingAttempt
                  text={chunk}
                  mode="short"
                  modelIpa={chunkIpa}
                  onPassed={() => setCurrentStep(2)}
                />
              ) : (
                <div className="drill-feedback warn mt-4">
                  <b>Chưa có cụm ngắn để shadowing</b>
                  <p>Bạn có thể quay lại Sổ lỗi hoặc chọn mức ôn ở cuối thẻ.</p>
                </div>
              )}
              {pronunciation.source_excerpt && (
                <div className="drill-source">
                  <div className="k">Từ câu trả lời gốc</div>
                  <div className="v">“{pronunciation.source_excerpt}”</div>
                </div>
              )}
            </>
          )}

          {currentStep === 2 && (
            <>
              <div className="drill-step-kicker">Bước 3 · Shadowing dài</div>
              <h2 className="drill-title" style={{ fontSize: 22 }}>
                Nghe mẫu dài rồi nhại lại
              </h2>
              <p className="drill-sub">
                Nghe đoạn mẫu 10–15 giây, nhại lại, rồi nghe lại bản của bạn. Không so sánh IPA ở
                bước này.
              </p>
              {longShadowing ? (
                <ShadowingAttempt
                  text={longShadowing.text}
                  mode="long"
                  onPassed={() => setCurrentStep(3)}
                />
              ) : (
                <div className="drill-feedback warn mt-4">
                  <b>Chưa có đoạn mẫu dài</b>
                  <p>
                    Kết quả chấm này chưa có câu trả lời mẫu đủ dài. Hãy chọn mức ôn ở cuối thẻ hoặc
                    quay lại sau.
                  </p>
                </div>
              )}
            </>
          )}

          {currentStep >= 3 && (
            <div className="drill-complete rounded-card border border-line bg-surface p-7 text-center">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-soft text-brand-deep">
                <CheckIcon size={26} />
              </span>
              <h2 className="mt-3 text-xl font-extrabold text-ink">Ba bước đã xong</h2>
              <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-muted">
                {wordScore != null ? `Bước đọc từ đạt ${Math.round(wordScore)}/100. ` : ""}
                Bạn có thể luyện lại từ khác cùng âm hoặc tự chọn mức ôn để ghi nhận.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {drill.next_set && (
                  <Link
                    href={`/practice?drill=${encodeURIComponent(drill.mistake_id)}&set=${drill.next_set}`}
                    className="btn btn-primary"
                  >
                    {drill.next_set === "B" ? "Luyện từ khác cùng âm" : "Quay lại từ gốc"}
                  </Link>
                )}
                <Link href="/mistakes" className="btn btn-outline">
                  Về Sổ lỗi
                </Link>
              </div>
            </div>
          )}

          <DrillRatingPanel
            mistakeId={drill.mistake_id}
            intervals={ratingIntervals}
            onRated={whenRated}
          />
        </section>

        {!compact && (
          <aside className="drill-side rounded-card border border-line bg-surface p-5">
            <h3 className="text-[17px] font-extrabold text-ink">Lộ trình luyện</h3>
            <p className="drill-sub">Ba bước. Ô của bước nào chỉ xanh khi bước đó hoàn thành.</p>
            {ladder}
            <div className="note mt-3">
              <MicIcon size={15} />
              <div>
                Ghi âm từng bước riêng. Không tạo bài Speaking mới, không dùng lượt chấm bài và
                không thay đổi kết quả cũ.
              </div>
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
