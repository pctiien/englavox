"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ApiPracticeDrill } from "@/features/learner/api";
import { CheckIcon, CloseIcon, MicIcon, PlayIcon } from "@/shared/ui/Icons";
import { drillTypeChipClass, drillTypeLabel, fullRetryHref } from "../lib/drill";
import { useShadowingRecognition } from "../lib/useShadowingRecognition";
import { PronunciationWordCheck } from "./PronunciationWordCheck";

function speak(text: string) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  window.speechSynthesis.speak(utterance);
}

function wordTokens(value: string | null | undefined) {
  return (value ?? "").toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

function matchedWordCount(expected: string[], heard: string[]) {
  const pool = [...heard];
  let matched = 0;
  for (const word of expected) {
    const index = pool.indexOf(word);
    if (index >= 0) {
      matched += 1;
      pool.splice(index, 1);
    }
  }
  return matched;
}

export function PronunciationDrill({ drill }: { drill: ApiPracticeDrill }) {
  const pronunciation = drill.pronunciation;
  const [pairChoice, setPairChoice] = useState<string | null>(null);
  const [pairChecked, setPairChecked] = useState(false);
  const [selfChecked, setSelfChecked] = useState(false);
  const recognition = useShadowingRecognition();

  useEffect(() => {
    setPairChoice(null);
    setPairChecked(false);
    setSelfChecked(false);
    recognition.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill.mistake_id, drill.set, pronunciation?.word]);

  if (!pronunciation) return null;
  const pair = pronunciation.minimal_pair;
  const chunk = pronunciation.chunk;
  const expectedWords = wordTokens(chunk);
  const heardWords = wordTokens(recognition.transcript);
  const matched = matchedWordCount(expectedWords, heardWords);
  const hasTranscript = recognition.transcript.trim().length > 0;
  const shadowingFallback = !recognition.supported;
  const steps = [
    ...(pair ? ["Nghe & phân biệt"] : []),
    "Đọc từ",
    ...(chunk ? ["Shadowing ngắn"] : []),
  ].map((label, index) => `${index + 1} · ${label}`);
  const wordStep = pair ? 2 : 1;
  const shadowingStep = wordStep + 1;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {steps.map((step, index) => (
          <span key={step} className="inline-flex items-center gap-2">
            {index > 0 && <span className="h-px w-5 bg-line" aria-hidden="true" />}
            <span className={`text-[11px] font-extrabold ${index === steps.length - 1 ? "text-ink" : "text-brand-deep"}`}>
              {step}
            </span>
          </span>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-card border border-brand/30 bg-brand-soft/40 p-3.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface text-brand-deep">
          <MicIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-extrabold uppercase tracking-[.08em] text-muted">
            {drill.set === "B" ? "Từ khác cùng âm" : "Đang tập trung vào"}
          </div>
          <div className="mt-0.5 text-sm font-extrabold text-ink">{drill.title}</div>
          <div className="mt-0.5 text-[11.5px] text-muted">
            {drill.set === "B"
              ? `Từ gốc: ${pronunciation.original_word} · Từ luyện: ${pronunciation.word}`
              : pronunciation.issue ?? "Không ghi lại cả câu trả lời cũ — chỉ luyện đúng từ và cụm chứa âm sai."}
          </div>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${drillTypeChipClass(drill.type)}`}>
          {drillTypeLabel(drill.type)}
        </span>
      </div>

      <div className="drill-grid">
        <section className="drill-card rounded-card border border-line bg-surface">
          {pair && (
            <>
              <div className="drill-step-kicker">Bước 1 · Nghe &amp; phân biệt</div>
              <h2 className="drill-title">Bạn nghe thấy từ nào?</h2>
              <p className="drill-sub">
                Nghe mẫu rồi chọn từ bạn nghe được. Đây là bước luyện tai trước khi đọc.
              </p>
              <div className="play-strip">
                <button
                  type="button"
                  onClick={() => speak(pair.target)}
                  className="play-dot"
                  aria-label="Nghe từ mẫu"
                >
                  <PlayIcon size={13} />
                </button>
                <div className="wave-line" aria-hidden="true">
                  {[8, 14, 20, 11, 24, 17, 9, 22, 14, 7, 18, 11, 23, 8, 15, 9, 21, 12].map((height, index) => (
                    <i key={index} style={{ height }} />
                  ))}
                </div>
                <span className="time">0:00 / 0:01</span>
              </div>
              <div className="drill-options two" role="group" aria-label="Chọn từ bạn nghe được">
                {[
                  { text: pair.target, ipa: pair.target_ipa, correct: true },
                  { text: pair.distractor, ipa: pair.distractor_ipa, correct: false },
                ].map((option) => {
                  const selected = pairChoice === option.text;
                  const right = pairChecked && option.correct;
                  const wrong = pairChecked && selected && !option.correct;
                  return (
                    <button
                      key={option.text}
                      type="button"
                      disabled={pairChecked}
                      aria-pressed={selected}
                      onClick={() => {
                        setPairChoice(option.text);
                        setPairChecked(true);
                      }}
                      className={`drill-option ${selected && !pairChecked ? "selected" : ""} ${
                        right ? "correct" : wrong ? "wrong" : ""
                      }`}
                    >
                      <span className="letter">{option.correct ? "A" : "B"}</span>
                      <span>
                        <b>{option.text}</b>
                        <small>{option.ipa}</small>
                      </span>
                      {right && <span className="mark"><CheckIcon size={15} /></span>}
                      {wrong && <span className="mark"><CloseIcon size={15} /></span>}
                    </button>
                  );
                })}
              </div>
              {pairChecked && (
                <div className={`drill-feedback ${pairChoice === pair.target ? "" : "warn"}`} role="status" aria-live="polite">
                  <b>{pairChoice === pair.target ? "Chính xác!" : "Chưa đúng."}</b>
                  <p>
                    Từ mẫu là <b>{pair.target}</b> {pair.target_ipa}. Hãy để ý âm đầu để phân biệt với
                    “{pair.distractor}”.
                  </p>
                </div>
              )}
            </>
          )}

          <div className="drill-step-kicker" style={{ marginTop: pair ? 22 : 0 }}>
            Bước {wordStep} · Đọc từ
          </div>
          <h2 className="drill-title" style={{ fontSize: 20 }}>
            Đọc từ “{pronunciation.word}”
          </h2>
          <PronunciationWordCheck word={pronunciation.word} ipa={pronunciation.ipa} issue={pair ? null : pronunciation.issue} />

          {chunk ? (
            <>
              <div className="drill-step-kicker" style={{ marginTop: 22 }}>
                Bước {shadowingStep} · Shadowing ngắn
              </div>
              <h2 className="drill-title" style={{ fontSize: 20 }}>
                Nghe mẫu rồi nhại lại
              </h2>
              <p className="drill-sub">
                Mẫu ngắn lấy từ câu trả lời gốc. Nghe một lần, nhại lại ngay, rồi nghe lại bản của bạn.
              </p>
              <div className="drill-shadow">
                <div className="meta">Cụm mẫu · 2–3 giây</div>
                <div className="model">{chunk}</div>
                <div className="hint">
                  Chỉ giữ cụm chứa âm sai để bắt nhịp và khẩu hình, không kéo dài thành cả câu trả lời.
                </div>
                <div className="play-strip">
                  <button
                    type="button"
                    onClick={() => speak(chunk)}
                    className="play-dot"
                    aria-label="Nghe mẫu cụm ngắn"
                  >
                    <PlayIcon size={13} />
                  </button>
                  <div className="wave-line" aria-hidden="true">
                    {[8, 14, 20, 11, 24, 17, 9, 22, 14, 7, 18, 11, 23, 8, 15, 9, 21, 12].map((height, index) => (
                      <i key={index} style={{ height }} />
                    ))}
                  </div>
                  <span className="time">0:00 / 0:03</span>
                </div>
                {shadowingFallback ? (
                  <div className="drill-feedback warn" style={{ marginTop: 12 }} role="status">
                    <b>Trình duyệt chưa hỗ trợ nhận diện giọng nói</b>
                    <p>
                      Hãy nghe mẫu, nhại lại ngay, rồi nghe lại bản của bạn để tự đánh giá. Không có
                      điểm tự động nào được tạo trong chế độ này.
                    </p>
                    <div style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        onClick={() => setSelfChecked(true)}
                        className="btn btn-outline btn-sm"
                      >
                        {selfChecked ? "Đã ghi nhận" : "Tôi đã nhại xong"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="drill-mic-row" style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (recognition.listening) recognition.stop();
                        else recognition.start();
                      }}
                      className="mic-circle"
                      aria-label={recognition.listening ? "Dừng nhại lại" : "Bắt đầu nhại lại"}
                    >
                      <MicIcon size={22} />
                    </button>
                    <div className="drill-mic-copy">
                      <b>{recognition.listening ? "Đang nghe bạn nhại lại…" : "Ghi âm nhại lại"}</b>
                      <span>
                        {hasTranscript
                          ? `Bạn đã khớp ${matched}/${expectedWords.length} từ.`
                          : "Bấm micro rồi nhại lại cụm mẫu. Không lưu bản ghi âm."}
                      </span>
                    </div>
                    <button type="button" onClick={() => recognition.start()} className="btn btn-primary" style={{ marginLeft: "auto" }} disabled={recognition.listening}>
                      {recognition.listening ? "Đang nghe…" : "Bắt đầu nhại"}
                    </button>
                  </div>
                )}
                {recognition.error && (
                  <div className="drill-feedback warn" role="alert" style={{ marginTop: 10 }}>
                    <b>Chưa nhận diện được giọng nói</b>
                    <p>{recognition.error} Bạn vẫn có thể nghe mẫu và tự nhại lại.</p>
                  </div>
                )}
                {hasTranscript && matched === expectedWords.length && (
                  <div className="note" role="status" style={{ marginTop: 10 }}>
                    <CheckIcon size={15} /> Bạn đã khớp toàn bộ cụm. Thử lại cho rõ hơn hoặc chuyển sang từ khác cùng âm.
                  </div>
                )}
              </div>
              {pronunciation.source_excerpt && (
                <div className="drill-context" style={{ marginTop: 14 }}>
                  <div className="k">Từ câu trả lời gốc</div>
                  <div className="v">“{pronunciation.source_excerpt}”</div>
                </div>
              )}
            </>
          ) : (
            <div className="drill-feedback warn" style={{ marginTop: 16 }}>
              <b>Chưa có cụm ngắn để shadowing</b>
              <p>Bạn vẫn luyện đúng từ với Check Pronunciation ở bước 2. Khi có câu trả lời gốc, bước shadowing sẽ xuất hiện.</p>
            </div>
          )}

          <div className="drill-next">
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
        </section>

        <aside className="drill-side rounded-card border border-line bg-surface p-5">
          <h3 className="text-[17px] font-extrabold text-ink">Lộ trình luyện</h3>
          <p className="drill-sub">
            Một lỗi phát âm không cần ghi lại cả câu. Luyện đúng âm, rồi mới ghép vào cụm ngắn và nhại theo mẫu.
          </p>
          <div className="drill-ladder">
            <div className="step active"><b>1 · Nghe</b><small>minimal pair</small></div>
            <div className="step active"><b>2 · Đọc từ</b><small>Check Pronunciation</small></div>
            <div className="step"><b>3 · Cụm ngắn</b><small>{chunk ?? "chưa có"}</small></div>
            <div className="step"><b>4 · Shadowing</b><small>2–3 giây</small></div>
          </div>
          <div className="note" style={{ marginTop: 14 }}>
            Chỉ lấy đúng từ và cụm chứa âm sai từ bài cũ. Không tạo bài chấm mới, không đổi điểm lần trước.
          </div>
          <div className="note" style={{ marginTop: 9 }}>
            Lần sau đổi từ/cụm khác cùng âm để bạn không học thuộc một từ.
          </div>
          <div className="mt-3">
            <Link href={fullRetryHref(drill)} className="btn btn-outline w-full">
              Luyện lại cả câu (dùng 1 lượt chấm)
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
