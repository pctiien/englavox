# Proposal — Practice result: keep Forecast bank visible + show attempt history of the question (for approval, not implemented)

Status: **proposal for approval — not implemented yet.**

Mockup assets:
- `mockups/proposal_practice_result_with_forecast_history.html`
- `mockups/proposal_practice_result_with_forecast_history.png`

## Problem (from user)
1. When a result is shown in `/practice`, the page switches to the full-width
   AI4IELTS result layout and the **Forecast QuestionBank disappears** — the
   user cannot pick another forecast question/topic.
2. The result view has **no attempt history** for the current question — the
   user cannot see/compare the previous attempts or re-practice from them
   (history page is separate).

## Revised layout (desktop ≥1100px)
Two columns (same grid as before), **both columns contain a result card and the
forecast bank stays mounted**:

- **Left column**
  1. Result card for current attempt (Part badge + question + `Nói lại`
     top-right, audio player with real waveform, transcript with inline
     highlights, legend).
  2. Card **"Lịch sử các lần luyện của câu này"** — list of attempts of the
     exact same question (newest first):
     - `Lần mới nhất` (highlighted, `Đang xem` tag) + date + transcript
       snippet + 4 criterion chips + `▶ Nghe` + `Nói lại`
     - older attempts: `Lần 2`, `Lần 1` … with `Xem kết quả` + `▶ Nghe`
     - clicking `Xem kết quả` loads that attempt into the result card on the
       left; `▶ Nghe` plays that attempt's audio (existing `/audio` endpoint);
       `Nói lại` opens recording with the same question.
- **Right column**
  1. Grading panel (OVERALL SCORE, 4 criteria, `Nhận xét | Sửa (N)`) — unchanged.
  2. **`Luyện Forecast · Part 1` compact bank** always visible under the
     grading panel: 16 topics (with ✓ done / pin icons) + questions of selected
     topic; each question shows a count badge when it has attempts.
     Clicking a question switches the result card to that question's latest
     attempt (and loads its history list); clicking a topic shows its questions.
- **Below (full width)**: sample answers (`Câu mẫu đã sửa lỗi` / `Câu mẫu nâng band`).

Other states:
- When the selected question has **no** attempts: result card shows the
  recorder state as today (with the forecast bank still visible on the right),
  and the history card shows an empty hint.
- On narrow screens the columns stack: result → history → grading → forecast.

## Data / API
All existing, no backend change:
- `GET /api/v1/speaking/history` → group client-side by `ielts_part + question`
  to build the per-question attempt list and counts.
- `GET /api/v1/speaking/status/{jobId}` → full result when switching attempt or
  question.
- `GET /api/v1/speaking/{jobId}/audio` → replay button per attempt.

## Implementation notes (after approval)
- `frontend/src/app/(app)/practice/page.tsx`: remove early `if (result) return`
  full-page split; keep the two-column grid always: left = `ResultPanel` (or
  recorder when no result) + `QuestionHistoryCard`; right = grading panel +
  `QuestionBank`. The grading panel is part of `ResultPanel` today — split it
  so the forecast bank can sit under it, or render the forecast bank as a
  second element inside the right column of `ResultPanel` (pass it as a node
  prop).
- Attempt list component: filter `historyQuery.data` by current question &
  part, newest first; `setResult(await getStatus(job_id).result)`;
  `setJobId(job_id)`.
- Keep `Nói lại` in header, no `Xong →` bar (done earlier).

## Open questions
1. Should selecting **another forecast question** replace the current result
   view (as mockup: result card switches) or keep the current result and only
   highlight the question? (Suggested: switch to that question's latest result
   — consistent with user's request “click đúng câu forecast đã luyện → show
   ra luôn”.)
2. Attempt list: show the transcript snippet (as mockup) or only scores + date?
3. Should the forecast bank on the result view be the **full** bank (topic list
   + questions) or a compact toggle? (Mockup: full but compact, scrollable.)
