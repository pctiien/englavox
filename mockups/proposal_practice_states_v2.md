# Proposal v2 — Luyện nói: default state = Forecast + recent attempts; result view = keep format; Forecast button swaps panel

Status: **proposal for approval — not implemented yet.**

Mockups:
- `mockups/proposal_practice_states_v2.html` (all 3 states)
- `mockups/proposal_practice_states_v2.png` (all 3 states stacked)
- `mockups/proposal_practice_default_state.png` (state 1, readable size)

## User decisions from review
1. The **Forecast button** in the grading panel (OVERALL SCORE row) does **not**
   open a drawer: clicking it **replaces the right panel with the original
   Forecast list** (topic list + question list, same as the initial practice
   bank). A `← Quay lại kết quả` affordance returns to the grading panel.
2. **"Nói lại"** button is **primary green** (currently ghost/outline).
3. Attempt history block below the result: **keep as mockup v1** (collapsed by
   default, expands list of attempts with `Xem kết quả` / `▶ Nghe` / `Nói lại`).
4. **Default when entering Luyện nói must NOT auto-show the latest result.**
   The default page shows:
   - left column: the selected question card (Part badge + question + `Nghe
     câu hỏi`) and the **recorder** ("Nhấn micro để ghi âm"), then below it a
     **"Các lần luyện gần đây"** list (5 most recent attempts across questions,
     each with question, part, date, duration, attempt count for that question,
     4 criterion chips, `Xem kết quả` / `Nghe` / `Xem chi tiết` if failed).
   - right column: the **Luyện Forecast · Part N** bank (topics + questions,
     question with attempts shows count badge).
   - Only when the user clicks a forecast question that has been practised
     → state 2 (result + attempts of that question).
   - A freshly graded recording (after the user finishes recording) goes to
     state 2 as today.
   - Do not auto-open the first question's result on page load / part switch
     (the auto-load added earlier is reverted in this proposal).

## States

### State 1 — default (Luyện nói tab)
```
[Luyện nói]  [Part 1] [Part 2] [Part 3]
┌──────────────────────────────────┐   ┌─ Luyện Forecast · Part 1 ── 64 câu · 16 chủ đề ┐
│ [Part 1] question     [Nghe CH]  │   │ [Work & St… ✓ 📌] │ Work & studies · Câu 1/4     │
│ [recorder: Nhấn micro để ghi âm] │   │ [Music ✓ 📌]      │ 1. What do you enjoy … (3)   │
├──────────────────────────────────┤   │ [Hometown 📌]     │ 2. …                          │
│ Các lần luyện gần đây · 5 gần nhất│   │ ...                   │ ...                          │
│ · question · date · 0:34 · 3 lần  │   └────────────────────────────────────────────────┘
│   chips 4 tiêu chí  [Xem kết quả] [▶ Nghe]                                           │
└──────────────────────────────────┘
```

### State 2 — click a forecast question with history (or after grading)
Same as the current result layout: left = question + audio (real waveform) +
transcript highlights + legend, below it **"Các lần luyện của câu này"**
(collapsed by default, expands to attempt rows), right = grading panel
(OVERALL SCORE + `☰ Forecast` button + criteria + `Nhận xét | Sửa (N)`), below
full-width sample answers. `Nói lại` button in the question header is **green**.

### State 3 — click `☰ Forecast` in the grading panel header
Right column switches from the grading panel to the **Forecast list** (topic
list + question list with attempt-count badges); header has
`← Quay lại kết quả` to switch back to the grading panel. Selecting a question
in this list loads that question's latest result (state 2 with the new question)
and returns the right panel to the grading panel.

## Behaviour summary
- Default: no result auto-load (revert the initial-load `loadLatestHistory`
  effect added previously).
- Click forecast question with attempts → load latest result + attempts list.
- Click forecast question without attempts → show recorder for that question.
- After recording/grading completes → show result (state 2).
- `☰ Forecast` toggles right panel between grading panel and Forecast bank;
  `← Quay lại kết quả` goes back.
- `Nói lại` button color → primary green.

## Files (after approval)
- `frontend/src/app/(app)/practice/page.tsx`:
  - remove the auto `loadLatestHistory` on initial load; keep it on explicit
    `selectQuestion` click only (when the question has history).
  - default (no result) layout: left column = question card + recorder +
    "Các lần luyện gần đây" list (from `getHistory`, latest 5, with
    `Xem kết quả` → `getStatus(job_id)` → result view; `▶ Nghe` →
    `getSubmissionAudio`), right column = QuestionBank.
  - result layout: left = ResultPanel + `AttemptsBlock`; right = grading panel
    (from ResultPanel) or ForecastBank when `showForecast` state is on; add
    `onOpenForecast` / `showForecast` / `onBackToResult` props to ResultPanel.
- `frontend/src/components/ResultPanel.tsx`:
  - add `onOpenForecast?: () => void` (render `☰ Forecast` button in OVERALL
    SCORE row) and make the right panel slot swappable by the parent (or accept
    `rightPanel?: ReactNode` override).
  - `Nói lại` button style → `bg-brand text-white` (primary green).
