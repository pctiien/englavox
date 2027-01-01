# IELTS_COACH_BACKLOG_2027.md — Prioritized Backlog for the Next Five Directions

**Status:** Proposed for owner approval; not implemented.
**Date:** 2027-01-01
**Research source:** [IELTS_COACH_RESEARCH_2027.md](./IELTS_COACH_RESEARCH_2027.md)
**Scope:** EnglaVox IELTS Speaking — frontend, Spring Boot backend, Python AI worker, content and product analytics.

> This backlog does not authorize schema, quota, pricing, prompt-contract or AI-cost changes by itself. Those are high-risk changes under `AGENTS.md` and need explicit owner approval of the final PR head.

> **UI-impact gate:** before starting any goal in this backlog, apply `AGENTS.md` §5.2. Goals with
> Large UI require owner-approved mockups before the goal is set and before UI code is written.
> Non-UI foundation work may be split out only when it adds or reveals no new UI.

---

## 1. Programme goal

Move EnglaVox from **"AI computes a band and lists errors"** to:

> **"AI remembers my speaking errors, tells me what to fix today, lets me practise it, and shows evidence of progress toward my exam date."**

### North Star

**Completed learning loops per weekly active learner.**

A completed loop = record → receive feedback → choose one fix → practise/retry → compare or schedule review.

### Programme success metrics

| Dimension | Metric | Baseline | Target |
|---|---|---|---|
| Activation | New users completing placement + first loop within 24h | Not instrumented | Establish in H1; set target after first cohort |
| Learning | Retry improvement on the selected fix | Not measurable | Majority of retries show improvement; track by fix type |
| Learning | Criterion improvement over 4 weeks | Not aggregated | Establish baseline; report per criterion |
| Retention | D7 / D30 | Not instrumented | Improve after H3; compare cohorts |
| Habit | Completed loops per weekly active learner | 0 | Establish baseline; target set after H2 |
| Access | Free learners completing a full 2-minute Part 2 | 0 by design | Available under H5.1 |
| Trust | Scores shown with confidence/explanation | Partial | 100% of readiness reports include estimate + confidence |
| Cost | AI cost per completed loop | Unknown | Measured; no regression beyond owner-approved threshold |

Baselines are "not instrumented" because the current admin has no product-analytics surface. Instrumentation is part of H1; targets should be set after the first two weeks of real data rather than invented now.

---

## 2. Selected five directions

| ID | Direction | Size | Depends on | Primary outcome |
|---|---|---|---|---|
| **H1** | Unified Learner Model & Account Sync | XL | — | Durable, cross-device learner memory for goals, attempts, mistakes, SRS, mock and roleplay |
| **H2** | One-Fix Learning Loop & Smart Mistake SRS | L | H1 | Feedback becomes one fix, a retry comparison, and scheduled review |
| **H3** | Goal, Placement & "Today's 10 Minutes" Daily Plan | L | H1, H2 | Learners get a baseline, a target and a clear daily plan |
| **H4** | Vietnamese Phoneme Gym | XL | H1, H2; H3 for scheduling | Personal sound profile and targeted pronunciation drills from real GOP data |
| **H5** | Exam Room & Access Alignment | XL | H1, H2, H3; H5.1 is an owner-approval-gated quick-win slice | Exam-faithful mock, transparent readiness report, and fair free access |

**Recommended delivery order:** H1 → H2 → H3 → H4 → H5.

**Exception:** H5.1 (free full Part 2 and a meaningful roleplay allowance) is small, high-impact and intentionally separated. It may ship earlier once the owner approves it, but must not delay H1.

### Sizing and priority legend

- **Size:** S = small, M = medium, L = large, XL = extra large. These are relative estimates, not delivery commitments.
- **Priority:** P0 = required for the direction's MVP; P1 = next useful increment; P2 = later/experimental.
- **Stories** are written from the learner's or operator's point of view. Acceptance criteria are the minimum required for acceptance; existing QA standards still apply.

---

## 3. H1 — Unified Learner Model & Account Sync

> **H1a/H1b split:** H1a is the non-UI foundation: profile, vocabulary/SRS sync, mock/roleplay
> persistence APIs, legacy import and event ingestion. H1b (UI-heavy roleplay/mock history
> list/detail, privacy/data controls and resume-session UX) is not part of H1a and needs
> owner-approved UI mockups before its goals are set.

### Outcome

One server-side learner profile is the source of truth for goals, attempts, mistakes, SRS state, mock sessions, roleplay sessions and pronunciation history. Browser storage becomes an import source/cache, not the only copy.

### Why now

- The roleplay-history gap is a direct user complaint.
- Vocab, flashcard, mock-session and forecast data currently disappear when browser storage is cleared or the learner changes device.
- Every personalization feature in H2–H5 needs durable data.
- Analytics is currently impossible at the product level.

### In scope

- Learner profile: target band, exam date, daily minutes, timezone, onboarding status, preferences.
- Server sync for vocabulary notebooks, SRS review state, mock sessions, forecast-pin/done state.
- Roleplay session and transcript persistence.
- Legacy `localStorage` import with a one-time reconciliation.
- Product-event taxonomy and ingestion.
- Basic privacy/data controls and retention hooks.

### Non-goals

- Teacher dashboard (later).
- Full conversational coach memory (later).
- New grading models or changes to the AI grading contract.
- Deleting/exporting the entire account (can be a separate privacy project if required).

### Stories

| ID | Story | Acceptance criteria (must) | Size | Priority |
|---|---|---|---|---|
| **H1.1** | As a learner, I can set and edit my target band, exam date, daily minutes and timezone, and they persist across devices. | Auth-scoped `GET/PATCH` learner-profile API; validation for target band/date/minutes; defaults for existing users; reload/device sync proven; tests and API docs. | M | P0 |
| **H1.2** | As a learner, my vocabulary notebooks, saved phrases and review schedule are available on another device. | Server CRUD for notebooks/entries/review state; one-time `localStorage` import; no duplicates; import is idempotent; existing notebook/flashcard UI keeps working; conflict rules documented. | L | P0 |
| **H1.3** | As a learner, after a roleplay call I can find the scenario, level, date and transcript in History on any device. | Roleplay session create/append/end; per-user session list and detail; transcript display; delete; no roleplay audio upload; legacy active state handled; E2E and authorization tests. | L | P0 |
| **H1.4** | As a learner, my mock-test composition and results are available across devices. | Persist mock session metadata and job links; list and result retrieval per user; local sessions imported once; authorization and deletion tests. | M | P0 |
| **H1.5** | As the product team, we can measure activation, learning loops, retention, feature use, quota exhaustion and AI cost without exposing personal data. | Versioned event taxonomy; ingestion for named events; no transcript/audio/PII in event payloads; user and timestamp dimensions; admin query path; event tests. | L | P0 |
| **H1.6** | As a learner, I can see and delete my stored recordings/transcripts, and export my learning data. | List recordings/transcripts; delete audio + DB rows + derived stats consistently; export JSON; retention job/config; audit log; user-facing copy; deletion tests in S3 and PostgreSQL. | L | P1 |
| **H1.7** | As a returning learner, my existing browser data is imported once without loss or duplication. | Import state marker; one-time copy of vocab/SRS/mock/forecast; server-first after import; cache/offline fallback; feature flag and rollback; migration tests. | M | P0 |
| **H1.8** | As a learner, if I reload during a roleplay session I can continue the same conversation instead of losing it. | Active session restore from server; scenario/level/messages restored; opening message not duplicated; clear "end session" behavior; E2E reload test. | M | P1 |

### H1 technical notes

- Use Flyway for schema; keep migrations reversible or forward-only with a documented rollback plan.
- Keep learner ownership checks in the repository/service layer, not only in controllers.
- Prefer explicit DTOs; do not expose internal prompt data.
- Add indexes for `user_id`, session date, submission status and event date.
- Decide whether `roleplay_sessions` and `roleplay_messages` are separate tables or a JSONB transcript; separate tables are easier to query and redact.
- This direction is **owner-review-gated** for schema, retention and privacy changes.

### H1 exit criteria

- Cross-device E2E passes for profile, vocab/SRS, mock session and roleplay transcript.
- Legacy import loses no data in a simulated migration.
- Event deck is live for the KPIs in section 1.
- Privacy/retention policy is documented before production data collection.
- No regression in existing grading, history, roleplay, quota or payment flows.

---

## 4. H2 — One-Fix Learning Loop & Smart Mistake SRS

### Outcome

Every graded answer leads to one concrete next action. The learner can retry the same question with that fix, compare attempts, and have the issue scheduled for spaced review.

### Why now

The product already produces rich feedback. The missing step is making it actionable and repeatable. This is the highest-leverage learning improvement per unit of engineering effort.

### In scope

- Normalized mistake records from existing result JSON.
- One-fix recommendation and retry-with-comparison.
- Mistake bank and UI.
- SRS scheduler for mistakes and saved phrases.
- Optional model-answer shadowing.
- Loop analytics.

### Non-goals

- New grading rubric or new AI model.
- Teacher review workflow.
- Full conversational coach.
- Automatic re-recording with AI speech; the learner records their own retry.

### Stories

| ID | Story | Acceptance criteria (must) | Size | Priority |
|---|---|---|---|---|
| **H2.1** | As the system, I can persist normalized mistakes from each completed grading result. | Canonical mistake types (pronunciation word/phoneme, grammar, vocabulary/upgrade); source attempt/user; dedupe/idempotency; missing-field handling; fixture tests covering real result shapes. | L | P0 |
| **H2.2** | As a learner, after a result I see exactly one recommended fix, why it matters, and a button to practise it. | Rule-based selection uses priority words and recurring errors; explanation is concise and evidence-linked; no more than one primary fix; "no critical fix" state; accessible on mobile/desktop; result panel regression tests. | M | P0 |
| **H2.3** | As a learner, I can retry the same question with one fix and compare the old and new attempt. | Retry starts from the result; new recording linked to the same question; before/after overall and criterion scores; selected fix is highlighted; WPM/pause delta if H4 metrics are available; quota messaging; history shows both attempts. | L | P0 |
| **H2.4** | As a learner, I can review my mistakes by type/status and open the source attempt. | "Mistake bank" accessible from Result, History and Vocabulary; filters by type/status/date; ignore/resolve actions; link to source attempt; empty/loading/error states; cross-device via H1. | M | P0 |
| **H2.5** | As a learner, my mistakes and saved phrases appear in a spaced-repetition queue at the right time. | FSRS or SM-2 decision documented; cards created from mistakes; due queue; rating updates interval; migration of current 1/3/7-day state; existing Flashcard UI integrated; scheduler tests. | L | P0 |
| **H2.6** | As a learner, I can shadow the existing corrected or band-up sample answer and record a one-fix retry. | Reuse existing sample answers and TTS; guided listen → shadow → record → compare; link to the selected one fix; before/after playback; accessible controls; no quota surprise; content-accuracy guard. | M | P1 |
| **H2.7** | As the product team, we can see whether learners select a fix, retry, and return to the mistake later. | Events: `feedback_viewed`, `fix_selected`, `retry_started`, `retry_completed`, `srs_reviewed`; funnel and improvement queries; no PII. | S | P1 |

### H2 technical notes

- Do not parse LLM prose in the UI to find errors. Normalize from the structured result contract; handle absent/renamed fields defensively.
- Keep the static grading `SYSTEM_PROMPT` contract unchanged unless owner-approved; mistake normalization should be post-processing.
- "One fix" selection should be explainable. Start with deterministic rules; avoid an opaque model choosing what to study.
- Retry comparison must account for different durations and question conditions; show absolute and delta values.
- SRS cards need context, not just a word. Store the source sentence/attempt and the specific issue.
- Track `retry_improved` conservatively; a single retry is evidence, not proof.

### H2 exit criteria

- From any completed result, a learner can reach a fix, retry, see a comparison, and have the error scheduled for review.
- Mistake bank and SRS are usable with expired/empty states and no duplicate cards.
- Loop metrics are live.
- No regression in practice, history, quota or result highlighting.

---

## 5. H3 — Goal, Placement & "Today's 10 Minutes" Daily Plan

### Outcome

A new learner can set a realistic goal, get a baseline, and see a concrete 10-minute plan for today. A returning learner sees an updated plan based on recent evidence.

### Why now

Most learners do not know what to practise next. A plan converts a collection of tools into a habit and a journey from today to exam day.

### In scope

- Short placement/diagnostic.
- Goal onboarding.
- Explainable daily plan generator.
- Dashboard "Today's 10 minutes".
- Weekly review.
- Lightweight data-driven coach note (not an open-ended chat coach).
- Reminder plumbing (in-app first; push/email later).

### Non-goals

- Conversational AI coach with open-ended memory (later; see L1).
- Teacher dashboard.
- New AI grading contract.
- Promising a guaranteed band or an official score.

### Stories

| ID | Story | Acceptance criteria (must) | Size | Priority |
|---|---|---|---|---|
| **H3.1** | As a new learner, I can complete a short placement to learn my current strengths and weaknesses. | 5–8 minute flow covering Part 1, Part 2 and Part 3-style tasks; baseline overall + four criterion scores; clear "practice estimate, not official" copy; stores attempts; skip option; allowance/quota requiring owner approval; mobile and error states. | L | P0 |
| **H3.2** | As a learner, I can set a target band, exam date, daily study minutes and preferred practice focus. | Onboarding form with validation; recommended realistic range from placement; editable later; clear explanation; stored in H1 profile; accessible and mobile-friendly. | M | P0 |
| **H3.3** | As a learner, I get an explainable daily plan based on my current data and available time. | Deterministic generator uses latest criteria, mistakes, due SRS, exam date and minutes; item types with deep links; quota-aware; no duplicate items; 5/10/15-minute variants; tests and explainability copy. | L | P0 |
| **H3.4** | As a learner, the home page shows "Today's 10 minutes" with a short checklist and a clear start button. | Plan card on dashboard; complete/skip/reschedule; progress state; empty/loading/error; mobile-first layout; accessible names; no conflict with existing dashboard content. | M | P0 |
| **H3.5** | As a learner, each week I see what I completed, what improved and what to focus on next. | Weekly aggregation of plan completion, criterion trend, recurring errors and next-week focus; no false precision; date/timezone correctness; responsive. | M | P1 |
| **H3.6** | As a learner, I get a short data-grounded coach note that explains my next step. | 1–2 sentence note from profile/latest attempts/mistakes; explainable and source-linked; no open-ended chat; fallback when data is sparse; AI output safely bounded; owner-approved provider budget. | M | P1 |
| **H3.7** | As a learner, I can receive an opt-in reminder for my daily practice. | In-app/email/browser reminder path chosen; timezone and quiet-hours handling; opt-in/out; no spam; delivery failure handling. | M | P2 |
| **H3.8** | As the product team, we can measure onboarding and plan adoption. | Events for onboarding step/completion, placement start/completion, goal set, plan opened, task started/completed/skipped, weekly review viewed; funnel queries; no PII. | S | P0 |

### H3 technical notes

- Do not build a plan generator that depends on expensive LLM calls for every page view. Start deterministic and cache; use AI only for the optional coach note.
- Plan tasks must be quota-aware and should not silently consume paid attempts. Show why an item is recommended.
- The placement is an assessment instrument; have a product/assessment review before claiming a baseline band. Use existing grading, not a new prompt contract.
- The placement's cost and whether it counts against daily quota require owner approval. Recommended: one free diagnostic per user; do not make new users pay a daily quota to find out where they stand.
- "Today's 10 minutes" should be a short action list, not a new dashboard with many charts. Charts belong to the weekly review.

### H3 exit criteria

- A new user can complete onboarding and see a plan in under ten minutes excluding placement recording.
- A returning user sees a plan updated by recent attempts/SRS.
- Plan items deep-link to the right practice surface and do not double-spend quota.
- Onboarding/plan metrics are live.

---

## 6. H4 — Vietnamese Phoneme Gym

### Outcome

Learners can see which sounds they mispronounce, practise them in short targeted drills, and see evidence of improvement over time.

### Why now

This is the strongest existing technical asset and a credible differentiator against generic AI speaking apps and content-heavy platforms. The GOP/phoneme pipeline and a per-word `pronunciation-check` with phoneme-level feedback already exist (transient audio); what is missing is a structured, longitudinal gym for Vietnamese learners.

### In scope

- Extend the existing transient per-word pronunciation-check path to structured short-sentence drills and aggregate learning history using the acoustic models, without the full LLM rubric.
- Phoneme mapping and a learner sound profile.
- Vietnamese-specific drill content and UI.
- Integration with results, daily plan, SRS.
- Optional model audio/shadowing.

### Non-goals

- A new acoustic model or a claim of phoneme-level certification.
- Accent training for every L1.
- Evaluation of spontaneous discourse with the pronunciation-only endpoint.
- Replacing the four-criterion grading flow.

### Stories

| ID | Story | Acceptance criteria (must) | Size | Priority |
|---|---|---|---|---|
| **H4.1** | As a learner, I can get phoneme-level feedback for structured word/sentence drills without waiting for a full LLM grade. | Technical spike extending the existing `word_check_queue`/pronunciation-check path; support documented short phrase/sentence formats; no grading prompt; validated input limits; latency target; response includes word/phoneme/IPA; transient audio policy; security/rate limit; fallback; tests. | L | P0 |
| **H4.2** | As the product, we can map worker phoneme output to a consistent IPA/sound inventory. | Mapping for ARPAbet → IPA; documented target inventory for Vietnamese learners; missing/low-confidence handling; unit tests with real worker fixtures. | M | P0 |
| **H4.3** | As a learner, I can see my top pronunciation issues and how they change over time. | Aggregation from attempts into a sound profile; top sounds and trend; context words; minimum-evidence state ("need more data"); visible from profile/result; no misleading precision. | M | P0 |
| **H4.4** | As a learner, I have targeted drills for the sounds Vietnamese learners most often mispronounce. | Reviewed library covering at least 8–10 priority sound areas; minimal pairs, words, short sentences, connected speech/stress; Vietnamese tips; model audio; teacher/linguist sign-off; content versioning. | L | P0 |
| **H4.5** | As a learner, I can complete a listen → speak → feedback → retry pronunciation session on mobile or desktop. | Builds on the existing PronunciationModal; adds structured session flow, retry and before/after; per-phoneme feedback; microphone permission/error states; accessible controls; reduced-motion; no horizontal overflow at 390px; E2E. | L | P0 |
| **H4.6** | As a learner, pronunciation practice is connected to my result, plan and review queue. | "Practise this sound" from result/priority word; plan includes pronunciation tasks; completed drills update profile/SRS; deep links work; no duplicate tasks. | M | P1 |
| **H4.7** | As a learner, I can hear model pronunciation and shadow it. | Model audio player with rate/loop; shadow recording; optional comparison; content rights documented; accessible; fallback when audio unavailable. | M | P1 |
| **H4.8** | As the product team, we can measure improvement and content quality. | Drill start/completion, retry success, top-sound improvement, drop-off; content issue reporting; alert if a drill has abnormal failure. | S | P1 |

### H4 technical notes

- **Architecture decision required:** reuse/extend the existing transient `word_check_queue` path, or add a separate low-latency path. The existing path supports single words only and does not store audio in S3. The H4.1 spike must compare latency, cost, queue contention, sentence-level accuracy and privacy before committing.
- The existing four-criterion LLM grading contract must remain unchanged. The pronunciation path should not call DeepSeek unless the owner approves a different cost model.
- Preserve the transient behaviour of per-word checks (no S3 storage). If sentence drills store audio, that is an explicit owner-approved retention decision and must follow H1.6.
- Isolated-word GOP can be less reliable than connected speech; validate with a teacher/linguist and avoid aggressive claims. Show "not enough evidence" states.
- Content should be reviewed, not auto-published from AI. A small, high-quality library is better than thousands of unreviewed drills.
- Mobile recording and playback must be tested on real devices; browser audio quirks are a real risk.

### H4 exit criteria

- A learner can see a sound profile from real attempts and complete a targeted drill.
- At least one integration path works: result → sound drill → retry → updated profile.
- Content is teacher-reviewed and versioned.
- The phoneme endpoint's cost/latency is measured and within the owner-approved budget.
- No regression in the existing grading flow.

---

## 7. H5 — Exam Room & Access Alignment

### Outcome

Learners can take a full, time-accurate IELTS Speaking mock in one continuous flow, receive a transparent readiness report, and experience a complete Part 2 and a meaningful roleplay session within the free allowance.

### Why now

- The current mock is a sequence of manual per-question steps, not a full exam experience.
- Free learners are cut off at 65 seconds in Part 2, which is the most important solo-speaking task.
- Two free roleplay turns are too short to demonstrate the value of the call experience.
- Competitors are converging on exam-aligned mocks and AI feedback; EnglaVox needs a credible exam surface that is honest about being an estimate.

### In scope

- Access-policy quick win: free full Part 2 and roleplay allowance.
- A continuous Exam Room mode (in addition to the existing quick mock).
- Rule-based examiner orchestration, timing and note pad.
- Score transparency and readiness report.
- Expanded full-exam forms.
- Entitlements/paywall copy and analytics.

### Non-goals

- Official IELTS certification or an official band score.
- Proctoring/anti-cheat infrastructure for a proctored exam.
- A 3D avatar/VR examiner.
- Teacher-review marketplace (later).
- Replacing the existing quick practice flow; it remains useful for daily practice.

### Stories

| ID | Story | Acceptance criteria (must) | Size | Priority |
|---|---|---|---|---|
| **H5.1** | As a free learner, I can complete a full 2-minute Part 2 once per day, and I get a roleplay allowance that supports a meaningful short session. | Owner-approved policy; `free_part2_full_once_per_day` (or equivalent) enforced server-side; roleplay turns/session rule configurable; pricing/quota copy updated; existing quotas/payments unaffected; analytics; tests. | M | P0 — owner gate |
| **H5.2** | As a learner, I can take a full IELTS Speaking mock in one continuous, timed session. | Exam Room mode; Part 1/2/3; 1-minute Part 2 prep; about 2-minute Part 2 speaking; auto transitions; no pause; note pad; progress/timer; autosave; resume after refresh; result at end; mobile/desktop E2E. | XL | P0 |
| **H5.3** | As a learner, the examiner behaves consistently and fairly during the exam. | Rule-based question sequencing; controlled follow-ups; no unfair interruptions; backchannels where appropriate; accent/voice choice; timekeeping; deterministic core for comparability; tests. | L | P0 |
| **H5.4** | As a learner, I have enough full exam forms to practise realistically. | At least 2–3 reviewed full forms (Part 1/2/3) with varied topics; version/date/source metadata; no unsupported forecast claims; content QA. | L | P0 |
| **H5.5** | As a learner, I receive a transparent readiness report after a mock. | Estimated band range (not a single official score); four criteria with evidence; confidence label and its basis; part breakdown; comparison with previous mocks; target gap; next actions; "practice estimate, not official" copy; mobile report. | L | P0 |
| **H5.6** | As a learner, I understand what is free and what needs Pro, and the entitlement is enforced consistently. | Pro/free feature matrix; clear paywall copy; server-side enforcement; no accidental loss of existing paid credits; upgrade CTA; analytics; refund/error handling unchanged. | M | P0 |
| **H5.7** | As the product team, we can see where learners abandon the exam and whether access changes help. | Events at exam start, part transitions, abandonment, completion, report view, paywall, upgrade; funnel/cohort queries; no PII. | M | P0 |
| **H5.8** | As a learner, I can share/export my readiness report for a teacher or parent. | PDF/link or equivalent; permission/privacy review; no audio/link exposure by default; expiry/revocation; accessible. | M | P1 |

### H5 technical notes

- **Access policy is business-critical.** The free Part 2 allowance and roleplay change must be designed with pricing/cost modelling and rolled out behind config/flags. Use server-side enforcement, not client-only checks.
- **Free Part 2:** 120 seconds once per day should remain within existing server duration validation; the backend needs a rule keyed by part/entitlement rather than only `max_duration_seconds`.
- **Roleplay allowance:** recommended target is "one meaningful session per day, up to about six user turns." Session-scoped enforcement depends on H1.3. An interim daily-turn increase can ship earlier if the owner prefers; the final model should be decided before public copy changes.
- **Exam timing:** follow the official 11–14 minute structure; do not compress Part 2 to 65 seconds for free users. If a session must be abandoned due to network issues, define whether quota refunds apply; this is an owner/product decision.
- **Examiner style:** the IELTS 2026 research supports controlled dialogue for fair/scoring-critical assessment. Keep a deterministic core and avoid a free-form LLM examiner deciding when to interrupt or what counts as an official score.
- **Confidence:** define an explicit MVP confidence method (e.g. audio quality, number of attempts, score variance, completeness) and label it honestly. Do not present a statistical confidence without validation.
- **Content:** expand the mock bank with reviewed forms; consider sharing tagged questions between practice and exam but keep versioned forms for comparability.

### H5 exit criteria

- A learner can complete a full timed Exam Room run on desktop and mobile; timing matches the official structure.
- A free learner can complete a full Part 2 and a meaningful roleplay session under the approved policy.
- Readiness reports always show estimate/confidence and never present themselves as official.
- Funnel events and cost metrics are live.
- Owner sign-off is recorded for quota/pricing changes.

---

## 8. Cross-cutting workstreams

These are required across the five directions, not separate optional epics.

### 8.1 Analytics event contract

Each user-facing flow must emit at least:

- `onboarding_started`, `onboarding_completed`, `placement_started`, `placement_completed`, `goal_set`
- `attempt_started`, `attempt_submitted`, `feedback_viewed`, `fix_selected`
- `retry_started`, `retry_completed`, `srs_card_added`, `srs_reviewed`
- `plan_opened`, `plan_item_started`, `plan_item_completed`, `plan_item_skipped`
- `phoneme_drill_started`, `phoneme_drill_completed`
- `roleplay_started`, `roleplay_ended`, `roleplay_history_viewed`
- `exam_started`, `exam_part_completed`, `exam_completed`, `exam_abandoned`
- `quota_exhausted`, `paywall_viewed`, `upgrade_started`
- `score_report_viewed` with a flag for estimate/confidence

Event schemas must be versioned, documented and tested. Do not send transcript text, audio URLs, email addresses or other PII in event payloads.

### 8.2 Analytics dashboard

A minimal internal query path is part of H1. A richer admin dashboard may follow in a later direction; it is not required to call H1 complete. Metrics must be defined before building charts.

### 8.3 Privacy and retention

- Define retention for graded audio, roleplay transcripts, phoneme drill audio and derived statistics.
- Provide user-facing controls for viewing/deleting/exporting at least the H1 data.
- Use least-privilege access; do not log audio/transcript contents.
- This is an owner-review gate for schema and user data.

### 8.4 Accessibility and mobile

- Each new surface must support keyboard operation, accessible names/states, focus management, 390px mobile and reduced-motion where animations are used.
- Follow the existing app's light/dark rules; call-room-only surfaces should retain their dark-room design.
- Test with browser CDP E2E and manual checks where microphone permissions/audio are involved.

### 8.5 Feature flags and rollout

- New schema/quota/plan/phoneme/exam features must be flag-controlled where practical.
- Keep rollback instructions and migration notes in the PR.
- Do not overwrite existing local data without an import/backup path.

### 8.6 AI quality and cost

- Keep the static grading `SYSTEM_PROMPT` contract unchanged unless owner-approved.
- Add eval fixtures for any new AI-facing output (coach note, roleplay summary).
- Measure API calls/cost per loop; avoid per-page-view LLM calls.
- Record model/provider latency and failure rates.

---

## 9. Backlog-wide Definition of Done

For every story:

- [ ] Acceptance criteria met on desktop (1440px) and mobile (390px).
- [ ] Keyboard/ARIA checks done for interactive UI.
- [ ] Light/dark and reduced-motion verified where applicable.
- [ ] Backend tests, frontend `tsc`, build, smoke and audit pass (scope-appropriate).
- [ ] Schema migrations tested; authorization tests included; no owner-data changes.
- [ ] Analytics events fire and are documented.
- [ ] API docs and user-facing Vietnamese copy updated.
- [ ] Feature flag/rollback documented where applicable.
- [ ] Existing flows (grading, quota, payments, roleplay, history) have no regression.
- [ ] Test fixtures and quotas restored.
- [ ] PR left open if high-risk (schema, quota/pricing, privacy, AI contract); otherwise merge per team policy.

---

## 10. Recommended release slices

| Slice | Contents | Exit condition |
|---|---|---|
| **R0 — Owner-approval-gated quick win** | H5.1 free Part 2 + roleplay allowance; event taxonomy from H1.5 can start in parallel | Quota/pricing changes approved, config-controlled, analytics live; no regressions |
| **R1 — Memory** | H1 (P0 and P1 where available) | Cross-device sync, roleplay history, learner profile, event ingestion live |
| **R2 — Loop** | H2 (P0; P1 as capacity allows) | One-fix retry and SRS visible; loop metrics live |
| **R3 — Guidance** | H3 (P0; P1 as capacity allows) | Placement/goal/plan usable; onboarding funnel measured |
| **R4 — Pronunciation moat** | H4 (P0; P1 as capacity allows) | Sound profile + drill flow live; content reviewed; cost/latency accepted |
| **R5 — Exam fidelity** | H5 (remaining stories) | Full Exam Room, readiness report, paywall and access policy complete |

The order is a recommendation. H4.1 (technical spike) and parts of H1.5 (event taxonomy) can run in parallel with earlier slices if the team has capacity, but their public surfaces should not ship before their data dependencies.

---

## 11. Open decisions required

| Decision | Recommendation | Owner / needed by |
|---|---|---|
| Free Part 2 allowance | One full 2-minute Part 2 per day; special allowance for placement; enforce server-side | Owner + backend, before H5.1 |
| Roleplay free allowance | One meaningful session/day, up to about six user turns; final model after H1.3 session persistence | Owner + product, before H5.1 public copy |
| Whether placement consumes quota | One free diagnostic per user; do not charge a daily practice quota for it | Owner + product, H3.1 |
| Retention period for audio/transcripts | Define explicit periods per data type; user deletion/export; no indefinite retention without policy | Owner + privacy, before H1 P1 |
| SRS algorithm | FSRS preferred; SM-2 acceptable fallback; document parameters and migration | Product/engineering, H2.5 |
| "One fix" selection | Deterministic, explainable rules first; no opaque model choice | Product/engineering, H2.2 |
| Pronunciation analysis architecture | Spike extending the existing `word_check_queue` vs a separate path; choose based on latency, cost, privacy and sentence accuracy | Engineering/owner, H4.1 |
| Pronunciation content owner/reviewer | Teacher/linguist review required; small high-quality library first | Owner, H4.4 |
| Exam Room entitlement | Pro-plus vs limited free trial; preserve current paid promises | Owner + business, H5.6 |
| Readiness confidence method | MVP label based on explicit inputs; validate before calling it statistical confidence | Product/assessment, H5.5 |
| Full mock form count | Start with 2–3 reviewed forms; expand via content ops | Owner/content, H5.4 |

---

## 12. Deferred directions (next waves)

These are intentionally **outside** the current five. They should be reviewed after H1–H5 or when their data/trigger conditions are met.

| ID | Direction | Why deferred | Trigger / dependency |
|---|---|---|---|
| **L1** | AI Coach with long-term memory and conversational planning | Needs reliable learner/error data; otherwise advice is generic | H1–H3 live with several weeks of data |
| **L2** | Roleplay Missions & outcome-based scenarios | Needs roleplay persistence and better access policy; missions require scenario content and evaluation criteria | H1.3 and H5.1 |
| **L3** | Teacher/Centre cockpit + human escalation/marketplace | B2B distribution and trust layer; needs attempts/mistakes/readiness data | H1/H2/H5; B2B pilot partner |
| **L4** | Hands-free companion + push/PWA/native | Depends on daily plan/content and mobile distribution; adds platform cost | H3 and H5 content |
| **L5** | Part 3 Sparring Partner | Focused argumentation coaching is valuable but secondary until exam/examiner engine exists | H5 examiner engine; roleplay upgrade |
| **L6** | Peer speaking rooms/community | High engagement potential, but moderation, critical mass and privacy risks | Later growth phase |
| **L7** | Content flywheel (AI-drafted, human-reviewed questions/scenarios) | Need content taxonomy/ops; risk of quality/trust issues if rushed | H5 content ops and review owner |
| **L8** | On-device pronunciation pre-check / other L1s / other exams | Expansion; later privacy/latency work | After H4 proven for Vietnamese IELTS |

This table is the "continue later" queue. Each entry should be re-evaluated with the latest metrics before it becomes a new epic; the research in [IELTS_COACH_RESEARCH_2027.md](./IELTS_COACH_RESEARCH_2027.md) remains the context.

---

## 13. Programme exit and next-wave intake

The five-direction programme is complete when:

1. All P0 stories in H1–H5 are shipped and accepted.
2. The North Star and supporting metrics are instrumented and have at least baseline data.
3. Cross-device sync, roleplay history, one-fix loop, daily plan, pronunciation Gym and Exam Room are usable end-to-end.
4. Privacy/retention and entitlement changes are owner-approved and documented.
5. The research and this backlog are updated with what was learned.

After that, the team should review the L1–L8 list with real usage and learning data, pick the next five, and repeat the research/backlog process. The deferral is deliberate: the next wave should be chosen from evidence, not from a static roadmap.

---

*Prepared as a docs-only proposal on 2027-01-01. No application code, schema, quotas or pricing were changed by this document.*
