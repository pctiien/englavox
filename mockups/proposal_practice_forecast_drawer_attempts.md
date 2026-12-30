# Proposal — Keep result layout, add Forecast drawer + compact attempts (for approval, not implemented)

Status: **proposal for approval — not implemented yet.**

Mockup: `mockups/proposal_practice_forecast_drawer_attempts.html` (+ PNG), drawer state in `proposal_practice_forecast_drawer_open.png`.

## Decisions
- Keep the **existing result layout unchanged**: two columns — left = question +
  audio + transcript + legend; right = grading panel (OVERALL SCORE, criteria,
  `Nhận xét | Sửa (N)`); sample answers below (full width).
- Don't push the Forecast bank into the right column (that changed the format).

## Additions
1. **Forecast button in the grading panel header** (next to `OVERALL SCORE 6.0 ±0.5`):
   `☰ Forecast` (green soft pill). Clicking opens a **drawer/overlay**:
   - header: `Luyện Forecast · Part 1` + `64 câu · 16 chủ đề` + close ✕
   - left: topic list (done ✓, pinned pin) — same topics as the practice bank
   - right: questions of the selected topic, each with a `N` badge = number of
     attempts (only if > 0)
   - selecting a question closes the drawer, sets it as current question and
     loads its latest completed attempt (existing `getHistory` + `getStatus`);
     topic click swaps the question list in the drawer.
   - if the user just wants to record without history: the drawer has the
     question list; picking a question without attempts leaves the recorder
     view for that question.
2. **Compact "Các lần luyện của câu này" block** under the transcript card (left
   column), **collapsed by default**:
   - header: `Các lần luyện của câu này` · `3 lần · lần mới nhất 20:28 29/12` · ⌄
   - expanded list (newest first): `Lần mới nhất` (highlighted, tag `Đang xem`)
     + 4 criterion chips + `▶ Nghe` + `Nói lại`; older rows `Lần 2`, `Lần 1` …
     with `Xem kết quả` (loads that attempt into the left result card) and
     `▶ Nghe` (plays that attempt's audio).
   - no transcript snippet by default to keep the block compact (optional
     hover/expand can show it later).
   - empty state (no history): block hidden or shows "Chưa có lần luyện nào".

## Data / API (no backend changes)
- `GET /api/v1/speaking/history` → group client-side by `ielts_part + question`
  for the attempt list + badge counts in the drawer.
- `GET /api/v1/speaking/status/{jobId}` → load result when selecting an attempt
  or another forecast question.
- `GET /api/v1/speaking/{jobId}/audio` → `▶ Nghe` per row.

## Implementation notes (after approval)
- `frontend/src/app/(app)/practice/page.tsx`:
  - keep the current result branch, but pass a `forecastSlot`/button into
    `ResultPanel` header (or lift the OVERALL SCORE header into practice page)
  - add `AttemptsBlock` (collapsed state, list of history filtered by question)
    under the transcript card
  - ForecastDrawer component (uses existing `questionsByPart`, `orderTopics`,
    pinned/done prefs) — selecting question calls existing `selectQuestion`.
- `frontend/src/components/ResultPanel.tsx`: add optional `onOpenForecast` prop
  to render the `☰ Forecast` button in the overall header; keep all existing
  formatting.
