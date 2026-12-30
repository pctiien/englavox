# Proposal — History grouped by question + re-practice (for approval, not implemented)

Status: **proposal for approval — not implemented yet.**

Mockup assets:
- `mockups/proposal_history_grouped.html`
- `mockups/proposal_history_grouped.png`

Reference: the Luyennoi "Lịch sử luyện tập" screen (grouped attempts per question,
collapsible card, band badge, per-criterion chips, replay button).

## Current problem
`GET /api/v1/speaking/history` returns one row per attempt (flat list). The
history page renders every attempt as a separate row and opening it shows a
single result — the user cannot see that a question was practised several
times, compare attempts, or start another attempt from that question.

## Revised UI (desktop)

```
┌─ Lịch sử luyện tập ──────────── 3 câu hỏi · 6 lần luyện ── [Tất cả|Part 1|2|3] [Mở tất cả] ┐
│ [Part 1] What do you enjoy most about study or work?   (3 lần luyện)      (6.5) ⌄          │
│   Từ 29/12/2026 · điểm gần nhất 6.5 · cao nhất 7.0                                        │
│   ── Các lần luyện ────────────────────────────────────── [Luyện lại câu này] ──────────  │
│   1  Lần mới nhất · 29/12/2026 16:31 · 0:09   [Xem chấm chữa] [Luyện lại]  (▶ nghe lại)   │
│      Yes, of course, study. I think study is one of my best favorites ...                 │
│      Trôi chảy 6.5 · Từ vựng 5.0 · Ngữ pháp 5.0 · Phát âm 5.5                              │
│   2  Lần 2 · 28/12/2026 09:12 · 0:11         [Xem chấm chữa] [Luyện lại]  (▶)              │
│   3  Lần 1 · 27/12/2026 18:40 · 0:07         ...                                           │
│                                                                                            │
│ [Part 1] Do you like music?                            (2 lần luyện)      (6.5) ⌄          │
│ [Part 1] What do you do in your free time?             (1 lần luyện)      ( – )  ⌄          │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Behaviour
1. **Group by question**: group key = `ielts_part + "::" + question_text`
   (exact match, case-insensitive trim). Order groups by latest `created_at`
   descending. Inside a group, attempts sorted newest first.
2. **Group header**: Part badge, question text, `N lần luyện` chip, latest
   date, latest band (circle), highest band; click toggles open/closed.
   Groups are closed by default; "Mở tất cả / Đóng tất cả" toggles all.
3. **Attempt row**: sequence number (Lần mới nhất, Lần 2, …), datetime,
   duration, short transcript summary (from `result.acoustic_details.transcript`,
   truncated ~180 chars, with existing inline highlight classes for
   grammar/vocab/pronunciation where data exists), 4 criterion scores as
   chips, `▶` replay (uses existing `GET /api/v1/speaking/{jobId}/audio`),
   `Xem chấm chữa` (opens the full ResultPanel for that attempt, existing
   view), `Luyện lại` (jump to practice with the same question).
4. **Re-practice**: `Luyện lại câu này` on the group and `Luyện lại` on each
   attempt navigate to `/practice?part=1&q=<encoded question>`. The practice
   page already reads `q` (currently by exact question match against the
   forecast bank) — extend it to accept `q` even when the question is not in
   the forecast bank (free-text question), and support `attempt` context.
   After submission the new attempt appears in the same group.
5. **Failed attempts**: still counted; show status badge "Chấm thất bại",
   no scores; `Xem chi tiết` shows the existing not-completed message.
6. **Part filter** at the top: `Tất cả | Part 1 | 2 | 3` (existing).
7. **Search/sort**: (optional, not in first cut) question search box; default
   sort by latest attempt.

### Data / API
- `/api/v1/speaking/history` already returns all fields needed (question,
  part, created_at, overall_band, duration_seconds, status, job_id). Grouping
  is done client-side — **no backend change required**.
- `GET /api/v1/speaking/status/{jobId}` is used lazily when a group/attempt
  is expanded (existing flow) to load the full result for the ResultPanel and
  the transcript summary.
- Practice page: accept `q` param for any question text (currently it only
  preselects when the text matches a forecast question). If the question is
  not found in the bank, keep the typed question and Part so the user can
  still record.

### Files to change (after approval)
- `frontend/src/app/(app)/history/page.tsx`: rewrite list into grouped cards
  (grouping util, collapse state, attempt rows, replay button wired to audio
  endpoint, Xem chấm chữa -> existing ResultPanel detail view, Luyện lại ->
  `/practice?part=..&q=..`).
- `frontend/src/app/(app)/practice/page.tsx`: honor `q` for arbitrary
  question text (free-text), and optionally prefill part.
- `frontend/src/lib/api.ts` maybe add `getSubmissionAudio` already exists
  (used by ResultPanel) — reuse a shared audio player or a small play button
  per attempt.
- No backend / worker change (grouping client-side from existing history API).

### Open questions
1. Should the group card show the **latest band** or the **highest band** in
   the circle? (Mockup: latest band circle, highest shown in sub-line.)
2. Transcript summary in the attempt row: show always (truncated) or only on
   hover/expand? (Mockup: always, ~2 lines.)
3. "Luyện lại" should open the practice page (with `q`) or start an inline
   recorder modal? (Mockup: navigate to `/practice?part=..&q=..`.)
4. Should there be a "So sánh" comparison of two attempts later? (Out of
   scope for this cut; noted as possible follow-up.)
