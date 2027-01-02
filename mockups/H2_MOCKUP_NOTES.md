# H2 UI Mockups — One-Fix Learning Loop & Smart Mistake SRS (Owner Review)

**Status:** design review only; awaiting owner approval.
**Revision:** 2 (2027-01-01).
**UI-impact classification:** None for product code — this goal produces mockups only. The future H2
implementation is a **Large UI** goal and remains gated on explicit owner approval of this set.

- Source of truth: [`englavox_h2_one_fix_srs_mockups.html`](englavox_h2_one_fix_srs_mockups.html) and the 18
  `englavox_h2_*.png` files in this folder.
- Capture helper: [`scripts/capture_h2_mockups.mjs`](scripts/capture_h2_mockups.mjs).
- Product/design sources: `IELTS_COACH_BACKLOG_2027.md` section 4 (H2.1–H2.7), `IELTS_COACH_RESEARCH_2027.md`,
  the approved H1b patterns in merged PR #29, and the existing app shell/tokens.
- **No product code, API, schema, quota, payment, grading prompt or worker contract is changed by this
  goal.** The result, history, vocabulary and flashcard surfaces around the new H2 elements are
  simplified context, not a redesign of those screens.

## 1. What is proposed

H2 turns an existing graded speaking answer into one concrete next action. The proposal is:

1. Show **exactly one rule-based recommended fix** after a result, with a short why-it-matters
   explanation and evidence from the structured result (`D1`, `M1`), plus a deliberate
   **no-critical-fix** state (`D2`).
2. Let the learner **retry the same question** with that one fix (`D3`), then show an
   **old/new comparison** using absolute values and deltas (`D4`, `M2`). The new attempt is a new
   history item; the old attempt is never overwritten.
3. Persist normalized mistakes into a **Sổ lỗi** (mistake bank) reachable from Result, History,
   Vocabulary and a proposed sidebar entry (`D5`, `D6`, `D7`, `M3`, `M5`). Rows support type/status/date
   filters, source-attempt links, “Đã xử lý” and “Bỏ qua” with reopen, and every row has “Luyện lỗi này”
   to start the focused retry for that mistake.
4. Integrate **lỗi cần sửa** and **từ đã lưu** into the existing Flashcard review experience with a
   due queue, source filter, context on each card, and rating buttons that show the next interval
   (`D8`, `D9`, `M4`). FSRS vs SM-2 remains an open owner decision.
5. States, accessibility and analytics requirements are documented below (`D10`, `H2.1`, `H2.7`).

H2.6 (model-answer shadowing) is P1 and is **explicitly out of scope for this P0 mockup set** (see
section 9).

## 2. Artboard index

| Board | File | Desktop/mobile | Theme | Shows |
| --- | --- | --- | --- | --- |
| D1 | `englavox_h2_d1-result-one-fix.png` | desktop | light | Result with exactly one recommended fix, evidence, practice CTA, mistake-bank entry |
| D2 | `englavox_h2_d2-result-no-critical.png` | desktop | light | Result with the “no critical fix” state and safe secondary actions |
| D3 | `englavox_h2_d3-retry-start.png` | desktop | light | Focused retry start: same question, selected fix, recorder, quota message |
| D4 | `englavox_h2_d4-retry-compare.png` | desktop | light | Old/new overall and criterion comparison, selected fix highlighted |
| D5 | `englavox_h2_d5-history-pair.png` | desktop | light | History showing both attempts, “So sánh”, and the “Sổ lỗi” entry |
| D6 | `englavox_h2_d6-mistake-bank.png` | desktop | light | Sổ lỗi: type/status/date filters, mixed statuses, direct “Luyện lỗi này” practice CTA, source and resolve/ignore actions |
| D7 | `englavox_h2_d7-vocab-entry.png` | desktop | light | Sổ từ vựng with the “Sổ lỗi” entry point |
| D8 | `englavox_h2_d8-flashcard-mistake.png` | desktop | light | Flashcard due queue with a mistake card, source context and rating intervals |
| D9 | `englavox_h2_d9-flashcard-saved.png` | desktop | light | Flashcard saved-phrase card with shared queue and schedule/migration note |
| D10 | `englavox_h2_d10-states.png` | desktop | light | State library: result gợi ý loading/error, Sổ lỗi loading/empty/error, lịch ôn empty/error, toast |
| D11 | `englavox_h2_d11-mistake-bank-dark.png` | desktop | dark | Sổ lỗi dark-token variant |
| D12 | `englavox_h2_d12-result-one-fix-dark.png` | desktop | dark | Result one-fix dark-token variant |
| M1 | `englavox_h2_m1-result-one-fix.png` | mobile | light | Result one-fix and score summary on mobile |
| M2 | `englavox_h2_m2-retry-compare.png` | mobile | light | Mobile retry comparison |
| M3 | `englavox_h2_m3-mistake-bank.png` | mobile | light | Mobile Sổ lỗi with filters, “Luyện lỗi này” CTA and actions |
| M4 | `englavox_h2_m4-flashcard-mistake.png` | mobile | light | Mobile mistake SRS card with 2×2 rating grid |
| M5 | `englavox_h2_m5-mistake-empty.png` | mobile | light | Mobile Sổ lỗi empty state |
| M6 | `englavox_h2_m6-result-one-fix-dark.png` | mobile | dark | Mobile result one-fix in dark mode |

The interactive HTML is a static review document; all buttons/links in the boards are represented
as spans. Accessibility intent and component semantics are documented in section 7.

## 3. Routes and entry points (proposed)

| Surface | Proposed route / entry | Notes |
| --- | --- | --- |
| Result one-fix card | Existing result view in `/practice` and the existing `/history?view=<jobId>` result view | Embedded new card; no new route and no change to grading or score calculation |
| Start focused retry | Existing `/practice` with `retry=<sourceJobId>&fix=<mistakeId>`, opened from the Result one-fix card or from “Luyện lỗi này” on any Sổ lỗi row | Reuses the existing recorder, same question, quota and grading pipeline; no new endpoint or grading contract. Final query names are an open decision. |
| Reopen comparison from History | Extend the existing `/history?view=<newJobId>` result view with `compare=<previousJobId>` | The “So sánh” action in D5 reopens the comparison for two attempts of the same question. Final param naming is open. |
| Sổ lỗi (mistake bank) | New `/mistakes`; proposed sidebar item “Sổ lỗi” | Entry points in Result card, History header, Vocabulary header and sidebar. Sidebar-item addition is an open decision. |
| Source attempt | Existing `/history?view=<sourceJobId>` | “Xem bài gốc” opens the original graded result, never re-scores it. |
| SRS / Flashcard | Existing `/flashcard`; add due/source queue integration | No new route. Existing saved-phrase queue is merged into the shared due queue; the standalone grammar quiz was removed from Flashcard by owner request on 2027-01-02. The source filter is new. |
| Mistake bank from Vocabulary | D7: “Sổ lỗi” action in the existing vocabulary action row | Also available via the proposed sidebar item and the other contextual entry points. |

No route in this table is implemented by this goal. `H1b` already provides `/history?view=<jobId>`;
the other additions are implementation proposals for the later Large-UI goal.

## 4. H2 story mapping

| Story | Design coverage |
| --- | --- |
| H2.1 normalize/persist mistakes | Data implications in section 5; no UI surface. D6/D7/D8 show source evidence and dedupe-aware grouping. |
| H2.2 one fix after a result | D1, D2, D10, M1, M6; rules and copy in section 6. |
| H2.3 retry with one fix and compare | D3, D4, D5, M2, and the state panels in D10. |
| H2.4 mistake bank | D5 entry, D6 desktop, D7 vocabulary entry, D10 states, M3 mobile, M5 empty; actions and filters in section 6. |
| H2.5 smart SRS for mistakes and saved phrases | D8, D9, D10 SRS states, M4; algorithm decision and migration in section 6. |
| H2.6 shadowing | Explicitly out of scope for this P0 set; see section 9. |
| H2.7 loop analytics | Event/query annotations in section 7; no analytics UI is mocked. |

## 5. H2.1 data implications (for the later implementation, not implemented here)

The mockups assume a durable, user-scoped normalized mistake record. The following is a proposal for
the implementation PR, not a schema that exists today:

| Field group | Suggested content | Why the UI needs it |
| --- | --- | --- |
| Identity | `id`, `user_id`, `type` (`pronunciation` / `grammar` / `vocabulary`) | Type filter, chips, grouping, analytics |
| Dedupe | Deterministic `normalized_key` (for example user + type + normalized word/phoneme, or normalized original→corrected sentence, or normalized phrase) | One mistake card, not duplicates from repeated results |
| Source | Source submission/job id, source question, part, attempt time | “Xem bài gốc”, context on SRS cards, date filter |
| Evidence | Structured evidence from result JSON (e.g. word, IPA, score, original/corrected sentence, saved phrase) | The one-fix why/evidence, SRS “Điều cần nhớ”, mistake-bank rows |
| Lifecycle | `status` (`open` / `resolved` / `ignored`), `first_seen_at`, `last_seen_at`, `resolved_at`/`ignored_at`, `occurrences` | Filters, “Đã xử lý”, “Bỏ qua”, “Mở lại”, recurrence priority |
| Scheduling | `due_at` plus algorithm-specific review state | Due queue and rating intervals; see H2.5 |

Rules to preserve in the implementation:

- Normalize from the existing structured result contract; **never parse LLM prose in the UI** to
  discover errors. Handle absent or renamed fields defensively.
- Reprocessing the same completed result must be idempotent: no duplicate mistake rows and no
  duplicated occurrence counts. A unique key or equivalent database guard is required.
- Missing structured fields mean “no candidate”, not an invented mistake.
- Keep the source attempt and a durable link to it. The UI opens `/history?view=<jobId>` and never
  re-scores that attempt.
- Cross-device state comes from H1. Local storage is not the source of truth for mistake status,
  scheduling or dedupe.
- A mistake that recurs after “Đã xử lý” or “Bỏ qua” needs a defined reopen rule (open decision).
- Implementation will need an additive database migration. That migration is high-risk and must be
  separately owner-reviewed, with migration/rollback tests and fixture coverage for real result
  shapes.

## 6. UX rules and copy

### 6.1 H2.2 — exactly one recommended fix

- **One primary fix only.** The card chooses one candidate for this result; it does not show a
  ranked list of alternatives. The user can still see all detailed feedback in the existing result
  panel and all open items in Sổ lỗi.
- **Candidate source:** structured pronunciation priority words, grammar corrections and
  vocabulary/upgrade fixes from the completed result.
- **Proposed deterministic selection:** (a) exclude `ignored` items; (b) treat an error recurring in
  at least two of the last five completed attempts as recurring, and pronunciation words below the
  existing priority threshold (currently `score < 65`) as priority candidates; (c) rank candidates by
  recurrence, then severity, then recency; (d) choose exactly one and record which rule won. Use
  stable tie-breakers so the same data always selects the same fix. Thresholds and weights are an
  owner/product decision, not an opaque model choice.
- **Why/evidence copy:** the card always explains in plain Vietnamese why the chosen item matters
  and cites the evidence (score, recurrence, type). Example in D1: “Think” 42/100, repeated in 2
  recent attempts, priority word. The link “Vì sao gợi ý này?” opens the rule/evidence explanation.
- **No critical fix:** if no candidate meets the threshold, show the positive state D2 instead of a
  weak or invented recommendation. The result remains fully usable and Sổ lỗi is still reachable.
- **Loading/error:** while the recommendation is being derived, keep the result visible and show a
  skeleton of the same size (D10). If deriving fails, keep the result intact, say the suggestion is
  unavailable and offer retry. Never block the graded result on the suggestion.
- **Quota/grading:** showing or tapping the suggestion does not consume a quota. Retry consumes the
  normal quota (see H2.3).

### 6.2 H2.3 — retry and comparison

- The focused retry starts from the one-fix card or from “Luyện lỗi này” on any Sổ lỗi row, and
  keeps the **same question, part and rubric**. It does not create a new question, change the AI
  prompt or change how grading works.
- D3 shows the focused fix, the same question, the existing recorder area and the quota message
  “Ghi lại dùng 1 lượt miễn phí hôm nay”. The final count/remaining message is owned by the existing
  quota UX; no new quota type is introduced.
- The retry recording is a new attempt in the same question group. The old attempt stays in History
  and in the mistake’s source link.
- D4/M2 compare **absolute values and deltas** for overall band and each criterion. The selected fix
  is highlighted (Phát âm in the example). WPM/pause deltas are only shown once H4 data is available;
  H2 must not invent those metrics.
- Copy explicitly frames one retry as a signal, not proof: “Một lần luyện lại là tín hiệu, chưa phải
  kết luận.” Retry completion updates the mistake/SRS state conservatively.
- History D5 shows both attempts, marks the retry, keeps “Xem chấm chữa” and “Nghe”, and adds
  “So sánh”. The group header continues to show the question and all attempts.
- Quota failure or grading failure must use the existing error/payment-message patterns; no new
  payment or quota behavior is introduced.

### 6.3 H2.4 — Sổ lỗi (mistake bank)

- **Default view:** open/active items, newest first. D6 intentionally shows “Tất cả trạng thái” with
  open, resolved and ignored rows so the filters and actions are visible in one review board.
- **Filters:** type (Tất cả / Phát âm / Ngữ pháp / Từ vựng), status (Tất cả / Đang cần sửa / Đã xử lý /
  Bỏ qua), date (Mọi thời gian / proposed 7 days / 30 days / custom) and newest-first sort.
- **Row content:** type chip, title, status, source question, source date, due/status date, and
  evidence/context. On mobile the same content stacks; actions remain full-width and tappable.
- **Actions:** “Luyện lỗi này” opens the focused retry for that normalized mistake on its source
  question/part with the fix preselected; it is the primary action on open, resolved and ignored rows.
  “Xem bài gốc” opens the existing graded result; “Đã xử lý” and “Bỏ qua” change status;
  resolved/ignored rows expose “Mở lại”. Status changes use the H2 toast feedback. No destructive
  delete of learning data is proposed.
- **Entry points:** result card, History header, Vocabulary action row and the proposed sidebar
  “Sổ lỗi”. Direct links to a source attempt are copyable and survive reload.
- **States:** loading, empty with “Luyện nói ngay” CTA, error with “Thử lại” (D10/M5), and a cached-data
  refresh failure that keeps already loaded rows visible.
- **Cross-device:** status, source links, due dates and dedupe come from durable H1-backed data, not
  local-only browser state.

### 6.4 H2.5 — Smart SRS decision (open) and migration

**Owner decision required: FSRS vs SM-2.** The boards use a **4-grade FSRS-style rating row**
(“Lại / Khó / Tốt / Dễ” with the next interval shown). This is a recommendation, not an
implementation choice. The revision 4.3 owner follow-up (2027-01-02) later removed the “Lại”
option from the self-rating UI while keeping the four-grade SRS API and scheduler contract.

| Option | Recommendation | Notes |
| --- | --- | --- |
| **FSRS** | Recommended | Better fit for a mixed mistake/saved-phrase queue and explicit difficulty/retention; requires freezing an FSRS version and parameters, documented target retention, and scheduler tests |
| **SM-2** | Acceptable fallback | Simpler and well understood; needs an explicit quality/grade mapping and documented interval rules; the UI would need a 3-or-4 grade mapping decision |

If FSRS is chosen, the implementation must document the FSRS version, default/optimized parameters,
target retention and review-log fields before coding. The intervals shown in D8/D9/M4 are
illustrative (1/2/4/7 days); the scheduler computes the real interval from card history. If SM-2 is
chosen, the notes must document its grade mapping and equivalent parameters.

**Migration of the current 1/3/7-day state:** preserve each saved phrase’s existing next due date and
history; map the current “Đã thuộc” / “Ôn lại sau” outcomes to the new scheduler’s initial state,
without duplicating cards or resetting learned phrases to “new”. A migration test and a no-data-loss
fallback are required. Mistakes start with no prior schedule and enter the queue once normalized.

Queue rules shown in the boards:

- One due queue contains both saved phrases and mistake cards; the “Nguồn” filter narrows to “Từ đã
  lưu” or “Lỗi cần sửa”, but the default shows both.
- A card always carries context: source question/attempt, the issue, evidence and “Điều cần nhớ”.
  A card is never just a bare word.
- Rating buttons show full labels and the next interval. Rating updates the card’s schedule; the
  UI should announce the result via `aria-live` and never rely on color alone.
- “Đến hạn hôm nay” is the default due queue; “Tất cả thẻ” remains available, as in the existing
  Flashcard page.
- Empty/error SRS states are in D10; the existing Flashcard empty/complete states remain available.

## 7. H2.7 analytics annotations (no analytics UI in this goal)

Proposed events, following the backlog names. Events must contain opaque IDs and numeric/type data
only — no transcript, audio URL, email or other PII.

| Event | Proposed properties | Trigger |
| --- | --- | --- |
| `feedback_viewed` | `result_id`, `has_fix`, `fix_type` (if any), `rule_version`, `entry` | The one-fix card is shown |
| `fix_selected` | `result_id`, `fix_id`, `fix_type`, `rule_version`, `entry` | “Luyện lại với một việc này” is activated |
| `retry_started` | `source_attempt_id`, `fix_id`, `question_key` | Focused retry recording starts |
| `retry_completed` | `source_attempt_id`, `retry_attempt_id`, `fix_id`, `overall_delta`, criterion deltas, conservative `improved` flag | Comparison result is available |
| `srs_reviewed` | `card_id`, `card_type`, `rating`, `next_interval_days` | A rating is accepted |

Useful product queries: the path from feedback viewed → fix selected → retry started → retry
completed, and SRS review return rates. A single retry is evidence, not proof; do not label it as
mastery. No analytics dashboard or new chart is part of these mockups.

## 8. Accessibility, keyboard, motion and responsive rules

- **Focus and semantics:** the one-fix card is a labelled region; its primary action comes before
  secondary actions. Filters are grouped with labels. Sổ lỗi rows are semantic list items; “Xem bài
  gốc” is a link, status changes are buttons with full text names.
- **Keyboard:** tabs and queue controls use Left/Right/Home/End as in the H1b `HistoryTabs` pattern;
  filter chips and rating buttons are reachable in logical order; focus rings use the existing app
  tokens; no focus trap is introduced outside dialogs.
- **Rating row:** each option has a visible label plus the next interval. Invoking it updates an
  `aria-live` status (“Đã ghi nhận: Tốt · lần tới 4 ngày”). Avoid disabled controls without an
  explanation while a save is in flight.
- **Toasts:** successes use `role="status"`, errors `role="alert"`; auto-dismiss after 6 seconds;
  never move focus. Cached rows remain visible on background refresh failure.
- **Touch targets:** at least 44×44 px on mobile for chips, actions, rating buttons and row actions,
  even where the visual is compact.
- **Color:** type/status use text labels and icons, not color alone; dark mode uses the existing
  `.dark`/artboard tokens. H2-specific type colors have light and dark variants in the mockup CSS.
- **Motion:** no new pulsing or looping decoration is required for H2. Existing reduced-motion rules
  from H1b remain; any future transition must respect `prefers-reduced-motion`. The static boards do
  not imply auto-advancing UI.
- **Responsive:** desktop uses the existing 240 px sidebar; mobile uses the existing 64 px rail and
  padding. Cards stack, the 4-grade desktop rating row becomes 2×2 on mobile, and the new nav item
  remains reachable in the mobile rail. Long titles wrap; buttons stay full-width on mobile where
  shown.

## 9. H2.6 — shadowing (explicitly out of scope for this P0 set)

H2.6 is P1 in the backlog. It is not mocked here so owner review can focus on the P0 loop. A later
P1 design should cover: reusing the existing corrected/band-up sample answers and TTS, listen →
shadow → record → compare, the selected fix context, before/after playback, accessible controls,
no quota surprise, and a content-accuracy guard. It must not be implemented from this P0 approval
without a separate owner-approved slice.

## 10. Open owner decisions

1. **SRS algorithm:** FSRS (recommended) vs SM-2; if FSRS, approve target retention and the process
   for freezing version/parameters; if SM-2, approve the grade mapping.
2. **Rating scale:** approve the 4-grade row for both mistakes and saved phrases, or keep the
   existing two-button saved-phrase habit and map it into the scheduler. The boards currently show
   one shared 4-grade model.
3. **One-fix selection:** approve the deterministic candidate types, recurrence window/threshold,
   severity ordering and the “no critical fix” threshold. The rules in section 6.1 are a proposal.
4. **Routes:** approve new `/mistakes`, the sidebar “Sổ lỗi” item, and whether retry/comparison use
   the proposed `/practice` and `/history` query parameters or dedicated routes.
5. **Sổ lỗi defaults:** default status/date filters; whether “Đã xử lý” or “Bỏ qua” auto-reopens
   when the same normalized mistake recurs.
6. **SRS card creation:** confirm that every active normalized mistake enters the due queue, or only
   the selected one-fix/critical mistakes. The boards assume all active mistakes appear in Sổ lỗi
   and the due queue.
7. **H2.6 scope:** confirm shadowing remains a later P1 slice (current proposal) or ask for a
   separate mockup set first.
8. **Cross-surface entry copy:** the proposed History/Vocabulary buttons use “Sổ lỗi” and the row CTA
   uses “Luyện lỗi này”; confirm those labels versus “Lỗi cần sửa” / “Sửa lỗi này” for consistency
   with product language.

## 11. Verification performed for this design goal

- `node mockups/scripts/capture_h2_mockups.mjs` captured **18/18** artboards. Revision 2 re-ran the
  full capture after adding the Sổ lỗi “Luyện lỗi này” CTA.
- Capture checks: 11 desktop shell boards + 6 mobile shell boards; the states board is intentionally
  shell-less; 0 empty content hosts; 0 broken images; 0 placeholder text; 0 horizontal overflow; 0
  runtime exceptions.
- Screenshot dimensions: desktop 1440×940 (D10 states 1440×1198); mobile 390×820, with M3/M4 expanding
  to fit their stacked content.
- Visual review confirmed: one-fix/no-fix states, retry steps and comparison deltas, both attempts in
  History, mixed-status Sổ lỗi rows and actions, all filters, 4-grade ratings, dark result/Sổ lỗi
  boards, and mobile layouts with no clipped actions.
- No product tests, app smoke or product audit were applicable because this goal changes no product
  code. No test data, API, SRS or database fixture was created or changed.

## 12. Review guide

Recommended review order:

1. `D1`/`D2` to decide the one-fix/no-fix contract and the selection thresholds.
2. `D3`/`D4`/`D5` to approve retry, comparison and history behavior (including quota copy).
3. `D6`/`D7` to approve Sổ lỗi filters, statuses/actions and entry points.
4. `D8`/`D9` plus section 6.4 to decide FSRS vs SM-2 and the saved-phrase rating/migration approach.
5. `D10`/`M1`–`M6` for states, accessibility and responsive details; `D11`/`D12` for dark tokens.
6. Use section 10 to reply with decisions before a Large-UI H2 implementation goal is created.

## 13. Changelog

- **Revision 1 (2027-01-01):** initial H2 design-only owner-review set: 18 boards, proposed routes
  and entry points, H2.1 data implications, deterministic one-fix proposal, FSRS/SM-2 decision
  notes, migration notes, accessibility/responsive rules, H2.7 events and open decisions. No
  product code or schema change.
- **Revision 2 (2027-01-01):** added “Luyện lỗi này” primary CTA on every Sổ lỗi row (desktop D6 and
  mobile M3), pointing to the focused retry for that mistake on its source question; updated notes,
  routes, actions, verification and open copy decisions. No product code or schema change.
- **Implementation note (2027-01-02):** the standalone Flashcard grammar quiz was removed by owner
  request after the approved H2 set was implemented. The shared due queue and Sổ lỗi/full-list
  split stay as approved; no new board is needed for this simplification. Type-specific grammar,
  pronunciation and vocabulary practice requested later is not part of this note and needs its own
  mockup review.
