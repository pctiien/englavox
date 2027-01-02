# H2 Practice Drills Revision 4.3 — Owner Feedback Review

**Date:** 2027-01-02
**Status:** Owner-approved and implemented in revision 4.3 (see WORK_LOG row 162). The original design-only mockups remain as the approved reference.

This revision responds to four rounds of owner feedback on the implemented revision 3 drills.
The approved revision 3 direction (type-specific pronunciation, grammar and vocabulary practice;
Sổ lỗi and Flashcard keep their role) stays in place. This revision changes the practice
interaction inside those screens.

## 1. Round 1 feedback (initial 7 points)

| # | Feedback | Design response |
| --- | --- | --- |
| 1 | “Cụm nào phù hợp với ý sau?” was unclear. What is “ý”? | Removed that generated question. It reused the grading explanation as a context clue and mixed “call the shots” with the stored answer “the one calling the shots”. Vocabulary fallback now shows the learner's own sentence with the weak phrase blanked, the intended meaning, and a free-text answer before revealing the suggestion. |
| 2 | After practising, the error was still in Flashcard. Put the practice inside Flashcard instead of a button. | On a mistake Flashcard, the practice is inline. The answer title, suggestion and “Điều cần nhớ” stay hidden until the learner has attempted the exercise. There is no “Luyện lỗi này” button on the card. Saved-phrase cards keep the existing Flashcard. |
| 3 | The vocabulary question only offered original and suggested phrases, so the answer was obvious. | Banked upgrades use a context with four options. Unbanked upgrades use blank + meaning + free-text recall, then show the learner's answer, the suggestion and the nuance. The suggestion is not offered as a choice before the attempt. |
| 4 | Recording should show a wave and offer “speak again” / “send” instead of grading as soon as recording stops. | The live state shows a wave and a stop control. The stopped state shows “Nghe lại bản vừa thu”, “Gửi để chấm” and “Thu lại”. Step 1 only turns green after the submitted check returns a result. |
| 5 | Let the learner hear their own shadowing attempt again. | Short and long shadowing have a “Nghe lại bản nhại” playback strip. The local recording is kept for playback in the session. Browser speech recognition is still optional for the word match. |
| 6 | Add a longer shadowing section of about 10–15 seconds. | Step 3 uses a 10–15 second passage from the speaking result's `sample_answer`, played with the existing browser speech synthesis. If the sample answer is too short, use a 10–15 second excerpt from the original transcript. No AI is called while practising. |
| 7 | The ladder should have only three steps: word, short shadowing, long shadowing. A step turns green only when completed. | The ladder and progress row have three steps. Completed steps are green with a tick; the current step is amber; future steps stay muted. Step 1 completes after the word check returns; step 2 after “Dùng bản này”; step 3 after “Hoàn thành bước 3”. Speech-recognition fallback uses “Tôi đã nhại xong” as the explicit completion action. |

## 2. Round 2 feedback (7 points)

| # | Feedback | Design response |
| --- | --- | --- |
| 1 | Explain what happens after choosing “Bạn thấy mức độ nhớ thế nào?”. For example, “Khó” means reviewing again in 2 days. | Each rating button now says what it does: “Luyện lại sau 1 ngày / 2 ngày / 4 ngày / 7 ngày”. A note below says “Chọn mức nào, thẻ sẽ quay lại sau số ngày tương ứng. Ví dụ: Khó → luyện lại sau 2 ngày.” The number comes from the existing FSRS next-interval preview. |
| 2 | Keep the “Bạn thấy mức độ nhớ thế nào?” box in every practice step, because the learner may want to skip the card at step 1. | The box is present in the Flashcard inline exercise and in every full drill step (D1, D3, D4, D5, D6, D7, M1, M2, M3, M5). It says the rating can be chosen at the current step to record the review and skip the remaining steps. Choosing a rating still calls the existing SRS review endpoint; it does not auto-rate. |
| 3 | Remove “Nghe hai câu” from grammar practice. | Removed from D3. |
| 4 | Remove the boxes “Nghe phân biệt là phần làm nóng tai tuỳ chọn, không tính trong ba bước.” and “Bản thu chỉ dùng để nghe lại trong phiên; không lưu vào tài khoản.” in pronunciation practice. | Removed both boxes. The optional minimal-pair warm-up row was also removed so pronunciation has exactly the three requested steps. The privacy clause is gone from the other pronunciation sidebar notes. |
| 5 | The mic icon should be in the middle of its box; it is currently off-centre on the word-reading screen. | The focus row centres the icon tile vertically. The icon remains on the left of the text block so the title and description can be read normally. |
| 6 | Short shadowing should show the learner's transcript and then compare IPA or give some form of scoring. | D6 and M5 show the model chunk with IPA, the learner's transcript and IPA, matched-word chips and a numeric “Điểm khớp từ” score. Round 3 below adds the IPA mismatch highlighting requested as a follow-up. |
| 7 | Long shadowing should also show the learner's transcript. IPA comparison is not needed, but there should be scoring. | D7, D9 and M3 show the learner's recognized transcript with the mismatching word highlighted, plus “Điểm khớp từ” (for example 29/30 words · 97%). No IPA comparison is shown in this step. |

## 3. Round 3 feedback (latest 3 points)

| # | Feedback | Design response |
| --- | --- | --- |
| 1 | In pronunciation practice, the memory box must still be at the bottom at any step, not on the right. | Moved the self-rating panel out of the right sidebar and into the bottom of the main drill card in D4, D5, D6, D7 and D9. It remains at the bottom of the Flashcard inline exercise and mobile boards. The right sidebar now holds only the three-step ladder and supporting notes. |
| 2 | In the short-shadowing IPA scoring step, compare IPA and colour the mismatching IPA segment red on the “BẠN NÓI” line. | D6 and M5 show target IPA and learner IPA on separate lines. In the example, the learner says “I hope in” but the recorded vowel is /hɒp/ instead of /həʊp/; the /hɒp/ segment is red. A legend says “Đỏ = âm lệch so với mẫu.” |
| 3 | What happens when the word-match score is low? | A minimum word-match score of **80%** is required to finish a shadowing step. Below 80%, the step stays current (amber), the finish button (“Dùng bản này” / “Hoàn thành bước 3”) is not offered, and the learner sees the red mismatch plus “Nghe mẫu” and “Thu lại”. The bottom rating box remains available to record the card and skip if the learner wants to stop. D11 shows both short and long low-score states. |

## 4. Round 4 feedback (latest 3 points)

| # | Feedback | Design response |
| --- | --- | --- |
| 1 | In pronunciation step 1, add/show the part that lets the learner hear the model. | D4, D5 and M2 now show an explicit “Nghe mẫu” player above the recording area: word “hope”, IPA /həʊp/ and a 1-second model strip. The learner can listen before recording or before reviewing their recording. |
| 2 | The mic icon in image 1 is still not centred; it sits too high. | Found the root cause: the tile used the shared `brand` class, whose sidebar-logo rule injected `padding: 2px 8px 22px` (top 2px, bottom 22px). Removed that padding/gap on the focus tile, kept the tile at 50px, and verified the SVG centre and tile centre are identical (D5: both y=5323.72px). D4, D5, D6, D7 and D9 use the same centred focus row. |
| 3 | In the short-shadowing IPA comparison, remove the “I”, “hope”, “in” chips. | Removed all word chips from D6, M5 and the D11 short-shadow low-score card. The “Câu mẫu” / “Bạn nói” transcript lines, their IPA, the red mismatch and the numeric word-match score remain. |


## 4. Confirmed decisions and behaviour

- **Self-rating:** after completing the exercise the learner chooses **Khó / Tốt / Dễ** (the owner
  removed the “Lại” option in the 2027-01-02 follow-up; the SRS API and scheduler still support
  rating 1). The system does not auto-rate the card. The existing SRS review endpoint and FSRS
  schedule remain the source of truth.
- **Rating at any step:** the box is always available at the **bottom of the drill card**, never
  in the right sidebar. Choosing a rating at step 1 records the review and closes the remaining
  practice steps for that card. This is the owner's requested skip path. It does not add a new
  mistake status.
- **After a rating:** the card leaves the due queue according to the selected interval. It stays
  in Sổ lỗi / “Tất cả thẻ” until it is resolved there or appears in a new speaking submission.
- **Long shadowing source:** `sample_answer` from the grading result. If it is shorter than the
  target, use a 10–15 second excerpt from the original transcript. No runtime AI generation.
- **Minimal pairs:** removed from the visible pronunciation flow so there are exactly three
  steps. Restoring it as an extra optional warm-up would be a separate owner decision.
- **Word-match score:** short and long shadowing use the browser speech-recognition transcript
  and token matching to produce the transparent “Điểm khớp từ”. The score is not presented as
  phoneme accuracy.
- **Completion target:** a shadowing step targets at least 80% word match. A low score keeps the
  step current and offers retry plus an explicit continue action added in the 2027-01-02
  follow-up; continuing marks the step complete. It does not auto-complete or auto-rate. The
  rating box remains the way to stop and record the card.
- **Existing result, history, quota, SRS and grading:** untouched.
- **Full drill page:** `/practice?drill=...` remains the deep-linkable page used by Sổ lỗi. It
  uses the same three-step ladder, recording controls, playback, transcript/score and self-rating
  panel as the Flashcard inline version. The rating is at the bottom of the card on both surfaces.

### 4.1 Technical dependency for IPA comparison

The mockup shows **phoneme-level IPA comparison** for the short chunk, not IPA derived only from
the recognized words. That is the only way to colour a slightly wrong vowel in the learner's
actual recording (for example /hɒp/ instead of /həʊp/) while the transcript still reads “I hope in”.

The current Check Pronunciation endpoint and AI worker score **one word per check**. Short
grammar/pronunciation phrase scoring therefore needs an additive short-chunk phoneme-check
extension: audio + expected chunk, per-phoneme/IPA scores mapped back to words, and a transient
result. It does not change the Speaking rubric, DeepSeek grading contract, quota or SRS. It is a
worker/API contract extension with AI-scoring impact, so it must be implemented behind the normal
owner review gate and verified separately. The word-match score can still come from browser
speech recognition; the IPA comparison needs this extension.

If the owner does not approve the phrase-level phoneme extension, the fallback is to show IPA
only for the model and the recognized text (without authentic phoneme-level red highlighting).
That fallback is less accurate and should be labelled accordingly rather than claiming to know
which phoneme was mispronounced.

## 5. Behaviour detail

### 5.1 Vocabulary

- **Banked upgrade (for example “very interesting” → “really rewarding”):** show a context
  sentence with a blank and four choices. The correct answer is derived from the bank.
- **Unbanked upgrade (for example “decision maker” → “the one calling the shots”):** show a short
  original-sentence context with the weak phrase blanked and a non-answer hint that names the
  original phrase. The learner writes a whole phrase and presses “Đối chiếu”. Then show what they
  wrote, the original phrase, the suggested phrase and the nuance. The app does not claim semantic
  equivalence it cannot verify; the final SRS rating remains the learner's.
- Do not use the grading explanation as a standalone “Cụm nào phù hợp với ý sau?” question.

### 5.2 Recording controls

- Step 1 has an explicit “Nghe mẫu” player with the target word and IPA above the recording area.
- Stopped: local playback, “Gửi để chấm”, “Thu lại”.
- After upload: phoneme/result display; step 1 is marked complete. The result remains visible
  until the learner presses “Tiếp tục bước 2”; the UI does not auto-advance.
- Short shadowing: model playback, then recording. The learner transcript, word-match score and
  IPA comparison (red mismatch) are shown alongside local playback. The redundant word chips
  have been removed. “Dùng bản này” completes step 2 when word match is at least 80%. Below 80%,
  the low-score state keeps the step current and offers “Thu lại” plus “Tiếp tục bước 3”, which
  completes it explicitly.
- Long shadowing: model passage and playback, then local recording and playback. The recognized
  transcript and word-match score are shown; no IPA comparison. “Hoàn thành bước 3” completes
  the step when word match is at least 80%; below 80% the low-score state offers “Thu lại” plus
  the same explicit “Hoàn thành bước 3” action.

### 5.3 Step states

- Done: green border/background and tick.
- Current: amber border/background, no tick.
- Future: muted, no interaction until earlier steps are done.
- A failed mic request, a cancelled recording or an incomplete check never turns a step green.
- A low word match never turns the step green and does not show the finish button.

### 5.4 Flashcard inline exercise

- Mistake cards show the exercise directly, not a CTA to a separate page.
- The answer title (`Dùng … thay cho …`), suggested phrase, grammar correction and
  `Điều cần nhớ` are hidden while the exercise is unanswered. They appear after the attempt.
- The self-rating panel is at the bottom and is available before the exercise is finished so the
  learner can skip the card and schedule it immediately.
- Saved-phrase cards are unchanged.
- If drill data is unavailable or cannot be built, the card falls back to the existing
  answer/rating view; no question is invented.

### 5.5 Owner follow-up implementation notes (2027-01-02)

- The self-rating row offers Khó / Tốt / Dễ only; the “Lại” option is removed from the Flashcard
  and drill UI. The API and scheduler keep the four-grade contract.
- The inline exercise uses the shared drill styling and spans the full Flashcard content width;
  the compact grammar/vocabulary layout is single-column.
- Flashcard cards do not render the legacy “Từ câu hỏi” box or the “FSRS-5 · mục tiêu 90%” chip.
- A fallback card keeps “Luyện lỗi này” pointing to `/practice?drill=<mistakeId>&set=A`, not the
  full-answer speaking retry.
- When a vocabulary upgrade has no stored original sentence, the drill reuses the sentence
  containing the original phrase from the learner's completed source transcript. If no matching
  sentence exists, the drill stays unavailable rather than inventing context.
- The pronunciation issue is shown once, in the green focus box, prefixed “Lỗi của bạn”; the
  duplicate note below the word-check recorder is removed.
- The explanatory “Chọn mức nào, thẻ sẽ quay lại sau số ngày tương ứng…” strip under the rating
  buttons is removed.
- The Flashcard sidebar no longer shows the schedule explanation or the legacy 1/3/7-day to FSRS-5
  migration note.
- Pronunciation step 1 keeps the phoneme result visible and requires “Tiếp tục bước 2”; it never
  auto-advances when the result arrives.
- The step 2 microphone control uses the shared 52px circular sizing, fixing the collapsed mic
  icon during shadowing.
- The below-80% result offers an explicit continue action; the copy now treats 80% as a target
  rather than a hard gate. Continuing marks the step complete without auto-rating.
- Free-recall vocabulary context is trimmed to a short window around the original phrase. The
  hint names that phrase and asks for the whole natural phrase, not a single word.
- Flashcard type-chip detection checks vocabulary evidence before `original_sentence`, so a
  vocabulary mistake that carries a stored sentence is still labeled “Từ vựng”.

## 6. Board manifest

Files are captured from
`mockups/englavox_h2_drill_revision4_mockups.html` by
`mockups/scripts/capture_h2_drill_revision4_mockups.mjs`.
PNG names use the prefix `englavox_h2r4_`.

| Board | PNG | State |
| --- | --- | --- |
| D1 | `englavox_h2r4_r4-d1-flashcard-inline-vocab.png` | Flashcard inline vocabulary, free recall, answer hidden, rating at the bottom |
| D2 | `englavox_h2r4_r4-d2-flashcard-inline-vocab-checked.png` | Vocabulary compared, memory note revealed, self-rating with interval labels |
| D3 | `englavox_h2r4_r4-d3-flashcard-inline-grammar.png` | Flashcard inline grammar, no audio button, rating at the bottom |
| D4 | `englavox_h2r4_r4-d4-word-record-live.png` | Word recording wave/stop; “Nghe mẫu” player; step 1 current; centered 50px mic tile; rating below the drill |
| D5 | `englavox_h2r4_r4-d5-word-record-review.png` | “Nghe mẫu”; stopped recording, playback, send/retake; centered mic; rating below the drill |
| D6 | `englavox_h2r4_r4-d6-short-shadowing-review.png` | Short shadowing, IPA comparison with red learner segment, transcript, word-match score, no word chips; rating below |
| D7 | `englavox_h2r4_r4-d7-long-shadowing-review.png` | Long shadowing, transcript with mismatch and 97% word-match score; rating below |
| D8 | `englavox_h2r4_r4-d8-flashcard-inline-pronunciation-complete.png` | Flashcard inline pronunciation complete, three green steps, self-rating |
| D9 | `englavox_h2r4_r4-d9-long-shadowing-dark.png` | Long shadowing transcript/score and bottom rating, desktop dark |
| D10 | `englavox_h2r4_r4-d10-states.png` | Loading, error, missing data, mic denied, speech-recognition/score fallback, short-sample fallback |
| D11 | `englavox_h2r4_r4-d11-low-score.png` | Low word-match states for short and long shadowing: red mismatches, no word chips, retry, no finish button, bottom rating |
| M1 | `englavox_h2r4_r4-m1-flashcard-inline-vocab.png` | Mobile Flashcard inline vocabulary and bottom rating |
| M2 | `englavox_h2r4_r4-m2-word-record-review.png` | Mobile “Nghe mẫu”, word recording review, send/retake and bottom rating |
| M3 | `englavox_h2r4_r4-m3-long-shadowing-dark.png` | Mobile dark long shadowing with transcript, score and bottom rating |
| M4 | `englavox_h2r4_r4-m4-flashcard-inline-pronunciation-complete.png` | Mobile Flashcard completed, bottom self-rating |
| M5 | `englavox_h2r4_r4-m5-short-shadowing-review.png` | Mobile short shadowing with IPA comparison, transcript, word-match score, no word chips and bottom rating |

## 7. Verification

- 16/16 artboards captured: 9 desktop shells, 5 mobile shells, 2 static state boards.
- 0 empty apps, 0 broken images, 0 placeholder text, 0 horizontal overflow.
- 0 runtime exceptions.
- Icon centring verified in the rendered page: the 22px SVG and the 50px tile share the same vertical centre on D5.
- Captured at 1440px desktop and 390px mobile; desktop and mobile both include dark boards.
- Design-only: no product code was changed and no test fixture or user data was touched.

## 8. Approval outcome

1. Approve these 16 boards as the UX for revision 4.3.
2. Confirm the **80% word-match gate** for shadowing steps, including the retry-only low-score
   state and the bottom rating box as the skip path.
3. Approve the additive short-chunk phoneme check needed for genuine IPA red highlighting, or
   choose the lower-accuracy fallback described in section 4.1.

After approval, implementation will follow these decisions and re-run the full backend, frontend,
browser-E2E, smoke and accessibility verification. The worker/API extension will be reviewed
again at the final head before any merge.
