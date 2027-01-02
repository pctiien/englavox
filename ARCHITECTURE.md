# ARCHITECTURE.md — System Design & Data Flows

## 1. High-Level Overview

The platform uses a **decoupled hybrid AI architecture** designed for low operating cost under a Freemium business model:
1. **Acoustic Layer (Self-Hosted Open-Source):** Evaluates physical speech properties (word-level timestamps, speech rate in WPM, hesitation pauses, and phoneme-level Goodness of Pronunciation) without commercial per-minute speech API fees.
2. **Semantic & Rubric Layer (DeepSeek API):** Evaluates vocabulary, grammar, coherence, and synthesizes band scores + Vietnamese feedback from compact acoustic JSON metrics using Context Caching.
3. **Core Backend (Spring Boot 3.x):** Manages Google OAuth 2.0 authentication, device/IP anti-abuse controls, stateless JWT security, atomic quota tracking, VietQR payment webhooks, and asynchronous job orchestration.

---

## 2. End-to-End Request & Processing Flows

### A. Speaking Submission & Grading Flow (Asynchronous)
```text
[Client Browser]
   │ 1. POST /api/v1/speaking/submit (Multipart audio + Bearer JWT)
   ▼
[Spring Boot API]
   ├── 2. Backpressure check (Redis LLEN speaking_jobs_queue < 30)
   ├── 3. ffprobe exact audio duration check (<= 65s Free, <= 185s Pro)
   ├── 4. Atomic quota/credit deduction in PostgreSQL
   ├── 5. Upload audio to MinIO / Cloudflare R2
   ├── 6. Persist SpeakingSubmissionEntity (status = PENDING)
   ├── 7. LPUSH job payload to Redis (speaking_jobs_queue)
   └── 8. Return HTTP 202 Accepted { "job_id": "..." }
                                          │
   ┌──────────────────────────────────────┘
   ▼
[Python AI Worker]
   ├── 9. BRPOP job from speaking_jobs_queue
   ├── 10. Download audio from S3/MinIO to temp file
   ├── 11. Run WhisperX (ASR + Forced Alignment) & ONNX INT8 Phoneme GOP
   ├── 12. Call DeepSeek API (JSON mode + Context Caching)
   ├── 13. Write result to Redis (job_status:{jobId}, TTL 24h)
   └── 14. POST /api/v1/internal/submissions/{jobId}/callback (X-Internal-Api-Key)
                                          │
[Spring Boot Internal Callback] ◄─────────┘
   ├── If COMPLETED: Persist overall_band & result_json to PostgreSQL
   └── If FAILED: Atomically lock is_refunded=TRUE and refund daily quota or paid credit
```

### B. Authentication & Session Lifecycle
```text
[Client] -- POST /api/v1/auth/google (idToken + deviceFingerprint) --> [AuthController]
   ├── Verify Google ID token signature & email_verified claim
   ├── Count existing users matching deviceFingerprint OR signupIp
   │     └── If < 2 accounts: grant 3-day free trial; else set trial_ends_at = now()
   ├── Issue 15m Access Token (JSON body) + 14d Refresh Token (HttpOnly Cookie)
   └── Store Refresh Token JTI in Redis (refresh_jti:{jti})

[Client] -- POST /api/v1/auth/refresh (HttpOnly Cookie) ------------> [AuthController]
   ├── Atomically delete old refresh_jti:{jti} in Redis (single-use rotation)
   ├── Verify user exists and is_banned == false
   └── Issue new 15m Access Token + rotated 14d Refresh Token Cookie
```

### C. VietQR Automated Payment Flow (SePay & PayOS)
```text
[Client] -- POST /api/v1/payments/create-order?package_code=CREDIT_10 --> [PaymentController]
   └── Create PENDING order with 8-digit orderCode & return VietQR URL (note: IELTS{orderCode})

[Bank / Gateway] -- POST /api/v1/webhooks/sepay OR /webhooks/payos ----> [PaymentWebhookController]
   ├── SePay: Verify "Authorization: Apikey <key>" header & regex match IELTS(\d+)
   ├── PayOS: Sort "data" keys alphabetically & verify HMAC-SHA256 signature
   ├── Atomic SQL: UPDATE payment_orders SET status='PAID' WHERE status='PENDING' AND amount_vnd <= paidAmount
   └── Grant +10/+30 paid_credits or extend plan_expires_at by +30 days
```

### D. Live AI Roleplay Flow (Synchronous Text Replies)
```text
[Browser /roleplay] -- GET /api/v1/roleplay/scenarios (Bearer JWT) --> [RoleplayController]
   └── RoleplayScenarioCatalog reads roleplay/scenarios.json (or ROLEPLAY_SCENARIOS_PATH)
         and returns only the public card fields, including each scenario's default level and
         selectable levels (internal prompt fields stay server-side)

[Browser /roleplay] -- POST /api/v1/roleplay/reply (Bearer JWT) --> [RoleplayController]
   ├── Request: { scenario_id, messages: [assistant opening, user/assistant turns...], level? }
   ├── RoleplayService: validate scenario/level/roles/content, keep the last 24 messages;
   │     an omitted level uses the scenario default, an unsupported level is 400
   ├── RoleplayScenarioCatalog: lookup by id and build the scenario's system prompt for the
   │     selected level from its role, setting, level profile, maxWords and guidance
   ├── RoleplayQuotaService: free/trial = 2 turns per Vietnam day; Pro = unlimited
   │     atomically increment daily_usage_quotas.roleplay_used_count; 402 when exhausted;
   │     refund the turn if the provider fails after the reservation
   ├── DeepSeekRoleplayClient: POST {DEEPSEEK_API_URL}/chat/completions
   │     model=deepseek-chat, short max_tokens, 5s connect / 30s read timeout
   └── Response: { "reply": "...", "daily_limit": 2|null, "remaining_today": 1|null }

[Browser] validates the reply, appends it to the transcript and speaks it with Web Speech
synthesis. Voice input uses the browser Web Speech API; no audio is uploaded for roleplay.
```

Roleplay state (scenario, timer, transcript) lives in the browser. The backend stores no
conversation rows, sends no `speaking_jobs_queue` messages, and never uses the 7/day speaking
grading quota: it only increments its own `daily_usage_quotas.roleplay_used_count` counter. Free
and trial users get 2 roleplay turns per Vietnam calendar day; an active Pro plan is unlimited.
Quota is reserved atomically before the provider call and refunded if the provider fails. Missing
configuration, provider failures and quota exhaustion become retryable errors; the browser rolls
back the optimistic user turn and restores the draft, or disables sending when free roleplay turns
are used up. The existing grading worker contract and `SYSTEM_PROMPT` are unchanged.

Scenarios are no longer compiled into either application. `RoleplayScenarioCatalog` validates and
loads `backend-springboot/src/main/resources/roleplay/scenarios.json` at startup (override with
`ROLEPLAY_SCENARIOS_PATH`, supporting `classpath:`, `file:` or a URL). The same file drives both
the card list served by `GET /api/v1/roleplay/scenarios` and the provider system prompts. Invalid,
empty or duplicate-id configs fail startup with a clear error. The frontend fetches the catalogue
with React Query and shows loading, error/retry and empty states. It filters cards by `category`,
lets the learner pick one of the scenario's `levels` per call, sends that level with each turn, and
keeps the chosen level for the active/ended screens and replay. Level-specific prompts vary the
vocabulary, sentence-complexity guidance, follow-up questions and reply word limit; they remain
server-side and per-scenario, so the IELTS grading worker prompt contract is unchanged.

Starting a call opens a full-viewport focus room (the regular app chrome is covered). "Thu nhỏ"
returns to the in-page call layout without ending the session; browser Back closes the call's
temporary history entry and returns to the scenario picker. The call's camera is an optional,
default-off local self-view from `getUserMedia`; it is not uploaded, sent to the AI provider or
used for grading. The microphone uses Web Speech API with `interimResults=true`; partial words
stream into a live caption on the desktop main stage (mobile keeps the live strip in the
transcript sheet). The app accumulates recognized fragments and sends them after its own grace
period rather than on the browser's immediate `isFinal` flag.

Voice auto-send now uses `continuous=true` with `interimResults=true`. The app accumulates final
and interim fragments instead of sending on the browser's `isFinal` flag. After a final fragment,
the caption shows "Đang chờ bạn nói tiếp" with a 1.5-second countdown; a new interim or final
fragment resets the countdown. When the countdown expires, the accumulated sentence is sent. The
composer switch "Tự động gửi khi hết câu" (default ON) controls that last step: when OFF, the
same grace period moves the sentence into the editable draft and shows a review notice instead of
sending. "Gửi ngay" still sends the current text immediately. Because some engines (notably
Android Chrome) end a continuous session after each utterance, `onend` commits the session text
and restarts recognition while the turn is active; four consecutive empty sessions stop the
retry loop. Aborts, errors and late `onend` callbacks from a finished recognizer cannot send a
second time. This timer is app-level: the browser's own endpointing latency is additional and
not configurable through the Web Speech API.
The speaker/mute, text input, quota handling and transcript avatar (EnglaVox) remain browser-side.
The speed control changes `SpeechSynthesisUtterance.rate` for the AI voice (0.75×-1.5×, default 1.0×)
and applies to the next utterance; it does not alter the learner's microphone or recognition.
Other in-page layers (practice results, history results, mock-test setup and vocabulary modals)
use the same history-layer pattern so browser Back closes the layer instead of leaving the route.
No roleplay API, provider prompt, rating/quota or database contract is changed by the call-room UI.

### E. Learner Model, Sync and Learning Events (H1a)

The H1a foundation adds a durable learner model under the authenticated
`/api/v1/learner/**` endpoints. New backend code lives in feature-first packages under
`com.ielts.speaking.learner.*` (`profile`, `vocabulary`, `mock`, `roleplay`, `events`, `importer`),
with each feature split into `controller`, `service`, `repository`, `entity` and `dto` subpackages.
Existing modules initially stayed in their original layer packages; the approved refactor moves
them in phases (see F).

The legacy `RoleplayController` at `/api/v1/roleplay` remains the stateless AI reply and scenario
endpoint. The new `learner.roleplay` controller (`/api/v1/learner/roleplay/sessions`) only stores
and reads transcripts; it does not call the provider or consume roleplay quota. The frontend calls
the legacy endpoint for a reply and the learner endpoint to persist the successful turns.

| Data | API surface | Notes |
| --- | --- | --- |
| Learner profile/goals | `GET/PUT /api/v1/learner/profile` | Target band, exam date, daily minutes, IANA timezone and onboarding status. Exam dates cannot be set in the past. |
| Vocabulary and SRS | `/api/v1/learner/vocabulary/**` | Notebooks, entries and review state. Create accepts an optional client UUID so a retry is idempotent; reviews use the existing 1/3/7-day schedule computed server-side. |
| Mock sessions | `/api/v1/learner/mock-sessions/**` | Metadata, JSONB questions and JSONB answers; `client_ref` preserves legacy local session identity. |
| Roleplay transcripts | `/api/v1/learner/roleplay/sessions/**` | A text-only session/message store. No roleplay audio is uploaded. Sessions can be listed and read for the later History UI. |
| Learning events | `POST /api/v1/learner/events` | Versioned (schema version 1) allowlisted event names, bounded JSON properties and no transcript/audio/PII payloads. |
| Legacy import | `POST /api/v1/learner/import` | Idempotent by `(user_id, client_ref)` for notebooks, entries and mock sessions; existing reviews are never overwritten. |

The frontend integration lives in `frontend/src/features/learner/` (`api.ts`, `session.ts`,
`sync.ts`, `events.ts`, `roleplayPersist.ts`, `useLearnerSync.ts`, `writeQueue.ts`). The protected
app shell waits for the first learner sync, using the existing loading state and adding no new
screen. On a browser's first run for an account, existing vocabulary/SRS/mock `localStorage` data
is imported once; later runs fetch the server vocabulary state and hydrate the local cache. A
different authenticated user clears the previous user's local learning cache before hydrating.
The local owner marker is scoped by the JWT subject. If sync fails, the app still opens with the
local cache and retries on the next app-shell mount.

New vocabulary writes are applied optimistically locally and pushed through an ordered queue;
client-generated UUIDs keep create operations idempotent. Flashcard reviews are stored locally
and reconciled from the server response. Roleplay sessions are created in the background when a
call starts; successful user/assistant turns are appended and ending the call marks the session
ended. Roleplay and transcript persistence are best-effort and never block the conversation.
The H1a UI impact is limited to the existing loading gate; history screens, privacy/data controls
and resume-session UX remain separate owner-approved UI slices.

### F. Feature-First Refactor Progress

The owner approved the target backend/frontend tree and phased migration in
`ARCHITECTURE_REFACTOR_PROPOSAL_2027.md`. The backend move is complete in two phases:

- **Phase 1:** `com.ielts.speaking.roleplay.{controller,service,dto}`,
  `com.ielts.speaking.speaking.{controller,service,entity,repository,dto}` and
  `com.ielts.speaking.admin.{controller,dto}`, with matching tests under `roleplay/service` and
  `speaking/service`.
- **Phase 2:** `identity`, `quota`, `billing` (including `scheduler` and its own `security`),
  `account`, `auth` and `shared` (`config`, `security`), with tests under the same feature paths.
  `PlanQueue*` and `ActivePlanDto` live in `billing`, which removes the former
  `billing <-> account` cycle.

No backend class remains in the legacy top-level `controller`, `service`, `repository`, `entity`,
`dto`, `security` or `config` packages. Both phases change package/import locations only; API
paths, DTOs, schema, quotas, payments, grading and worker contracts are unchanged. The frontend
shared foundation is Phase 3: shared UI, theme, layout, hooks, stats, types, query provider and API
client live under `src/shared/**`, `AuthProvider` lives in `src/features/auth`, and `lib/api.ts` is
split into `shared/api/client.ts` plus per-feature `api.ts` modules. `AppShell` now receives
`account` and `streak` from the protected app layout so `shared` has no feature imports; the
layout still runs the history query only after the auth/learner gate. Phase 4a-4c moved the
auth/landing/dashboard, speaking/practice/history and vocabulary/flashcard pages, components and
feature libraries under `src/features/**`; Phase 4d-4e then moved roleplay/mock and
billing/account/admin. Every feature route file is now a thin re-export, and the top-level
`src/components/` and `src/lib/` folders no longer exist. Phase 5 adds the boundary guardrail in
`scripts/check-architecture.mjs` and final documentation. Two class-location corrections were
needed while enforcing the boundary rules: `UserRole` now lives in `shared.security` (used by both
`identity.User` and the security classes), and `PlanType` in `identity.entity` (a user attribute
used by billing, speaking and roleplay). This removes the shared->identity and identity->billing
edges; the backend feature graph is acyclic. Frontend cross-feature imports are explicitly
allowlisted. The guardrail enforces feature-level edges, shared/app boundaries and cross-feature
controller isolation; pre-existing cross-feature entity/repository imports and the optional
controller-to-repository cleanup remain follow-ups. The script allowlists are the canonical
current feature graph.

### G. H1b Backend APIs (roleplay session management and recording deletion)

The backend foundation for H1b adds only the endpoints needed by the approved history/privacy/resume
flow; it does not add learning-data export or delete-learning-data APIs.

| Capability | Endpoint | Contract |
| --- | --- | --- |
| Reopen a roleplay session | `POST /api/v1/learner/roleplay/sessions/{sessionId}/reopen` | Owned session only. Clears `ended_at`, returns the session detail plus the transcript, and returns `409` if another session is active. Reopening an already-active session is idempotent. |
| Delete a roleplay session | `DELETE /api/v1/learner/roleplay/sessions/{sessionId}` | Owned session only; hard delete. `roleplay_messages` cascade through the V5 foreign key. |
| Delete a mock session | `DELETE /api/v1/learner/mock-sessions/{sessionId}` | Existing H1a endpoint; hard delete of the session metadata. |
| List voice recordings | `GET /api/v1/speaking/recordings` | Owner-scoped speaking submissions that still have audio; includes part, question, duration, creation time and object size when S3 metadata is available. |
| Delete recording audio | `DELETE /api/v1/speaking/recordings/{submissionId}/audio` | Removes only the S3 object and clears `audio_storage_key`; the submission, grade, feedback and payment records remain. Idempotent when the audio is already gone. |

`GET /api/v1/speaking/history` now includes `has_audio`. The existing authenticated audio stream
returns `404` after the recording audio is deleted. Flyway `V6__allow_deleted_recording_audio.sql`
only drops the `NOT NULL` constraint on `speaking_submissions.audio_storage_key`; existing rows
are unchanged. The H1b frontend consumes these APIs as described in section H.

### H. H1b Frontend Surface (resume, history and privacy)

H1b adds no further API or schema changes beyond section G. The UI is feature-owned and reaches the
app through thin route files:

- **Resume (`/roleplay`):** the active-session card is pinned above the scenario grid. A
  `?resume=<roleplaySessionId>` deep link reopens the same stored session, restores its transcript
  into the existing focus call room without generating a new opening message, and reuses the
  one-active-session conflict dialog. Ended sessions remain resumable through the same path. The
  shared `Dialog` uses native modal semantics plus explicit `role`/`aria-modal`/title/description
  labelling; `ToastProvider` provides `role="status"` successes and `role="alert"` errors.
- **History (`/history`):** tabs for Luyện nói (the existing grouped speaking list, unchanged),
  Roleplay and Thi thử; counts are loaded from the same owner-scoped APIs. `?view=<jobId>` opens
  the original graded `ResultPanel` for a speaking job. Roleplay history pins the newest active
  session, keeps ended sessions in the list, and opens `/history/roleplay/[sessionId]`. Mock
  history opens `/history/mock/[sessionId]`; questions are grouped by stored Part and answered
  rows link to the original graded ResultPanel by `jobId`. Mock deletion removes only the mock
  metadata; graded speaking submissions, recordings, quota and payment records are untouched.
- **Transcript rendering:** roleplay detail and the resumed call-room transcript render only the
  last 8 messages by default. “Xem tin nhắn cũ hơn” loads older messages in 8-message chunks. This
  is a rendering cap only: full messages remain persisted, and the AI reply context still follows
  `ROLEPLAY_HISTORY_LIMIT` (24).
- **Privacy (`/account/data`):** read-only counts for notebooks/entries, speaking submissions,
  roleplay sessions, mock attempts and recordings, combined from the owner-scoped learner,
  speaking and recording APIs. There are no export or delete-learning-data controls. Voice
  recordings are managed separately: each row shows the speaking question, part and available
  band (joined from speaking history), plays through the authenticated audio endpoint with a
  circular progress ring around the play/pause control, downloads the same audio and deletes it
  after confirmation. Deletion removes only the S3 object and clears `audio_storage_key`; the
  submission, grade, feedback and history remain.
- **Audio availability:** `has_audio` is respected by existing speaking-history and practice
  play buttons, and `ResultPanel` hides its audio bar when the recording was deleted. Roleplay
  transcripts remain text-only and never show an audio player.
- **Boundaries:** intentional H1b edges are `history → learner/roleplay/speaking` and
  `account → learner/speaking`; `scripts/check-architecture.mjs` is the canonical list.

### I. H2 Frontend Surface (one-fix, retry, Sổ lỗi and SRS)

H2 frontend work reaches the app through existing routes plus `/mistakes`:

- **Result one-fix:** `OneFixCard` renders inside `ResultPanel` for practice and history results.
  It fetches the deterministic one-fix response, emits UI `feedback_viewed` / `fix_selected` events,
  and links to the type-specific drill `/practice?drill=<mistakeId>` (the previous `/practice?retry=<sourceJobId>&fix=<mistakeId>` remains available as a secondary full-answer retry).
- **Focused retry and compare (secondary):** The original full-answer route still locks the source question while retry metadata is present and forwards `retry_source_job_id` / `retry_fix_id` on the existing submit call. After completion,
  `AttemptCompare` shows absolute overall/criterion values and deltas without creating new scores.
  History links two completed attempts with `?view=<attempt>&compare=<otherAttempt>`. Type-specific drills are the default CTA; the full-answer retry is secondary.
- **Sổ lỗi (`/mistakes`):** default OPEN/newest list with type/status/date filters, whole-account
  counts, source links, resolve/ignore/reopen and a primary “Luyện lỗi này” action on every row. It
  returns a 404-state and an error/retry state without replacing cached rows.
- **Flashcard (`/flashcard`):** the shared FSRS-5 due queue from `/api/v1/learner/srs/due` replaces
  the old fixed 1/3/7-day phrase-only queue. Tabs are “Đến hạn hôm nay” / “Tất cả thẻ”, source filter
  is all/phrases/mistakes, and each card exposes the Khó/Tốt/Dễ self-rating options with
  server-computed next intervals (rating 1/Again remains supported by the SRS API and scheduler
  but is not offered in this UI).
  The standalone grammar quiz was removed from Flashcard by owner request (2027-01-02); the page is now focused on the shared due queue only.
- **Library vs review:** Sổ lỗi is the full management list; Flashcard is the daily due-review
  session. This division is intentional: every normalized OPEN mistake can be listed and managed
  in Sổ lỗi, while Flashcard only shows cards due today for spaced review. New cards are due
  immediately, so a new mistake can appear in both. Revision 4.3 renders mistake practice inline on
  the Flashcard; the answer title, suggestion and “Điều cần nhớ” stay hidden until the attempt, and
  the learner rates the card at the bottom of the card. Inline mistake cards have no “Luyện lỗi
  này” CTA. If drill data is not available, the card falls back to the existing answer/rating view
  and keeps a “Luyện lỗi này” CTA pointing to `/practice?drill=<mistakeId>&set=A` (never directly
  to the full-answer speaking retry). Saved-phrase cards keep their existing behaviour. Flashcard
  cards no longer render the legacy “Từ câu hỏi” box or the “FSRS-5 · mục tiêu 90%” chip.
- **Visual tokens:** the Sổ lỗi nav/link icon is the mockup alert-triangle. Type chips follow the
  mockup tokens: pronunciation purple, grammar blue, vocabulary orange (with light/dark variants).
- **Boundaries:** intentional H2 frontend edges are `speaking → learner` (one-fix/read APIs),
  `practice → learner` (selected fix), `mistakes → learner`, `flashcard → learner/practice`
  (revision 4.3 inline practice components), `flashcard → speaking/vocabulary` and `history →
  learner/speaking`. `scripts/check-architecture.mjs` is the canonical list.
  History and privacy components live under their feature folders; the new app routes are thin
  re-exports.


### J. H2 Revision 3 — Type-Specific Practice Drills

The owner-approved revision 3 flow is reached through `/practice?drill=<mistakeId>&set=A|B`.
`app/(app)/practice/page.tsx` selects `PracticeDrillPage` when `drill` is present and otherwise
keeps the existing `PracticePage`. Sổ lỗi, Flashcard and one-fix CTAs now open the drill for the
mistake; the previous `/practice?retry=<sourceJobId>&fix=<mistakeId>` route remains as a secondary
“Luyện lại cả câu” link in the drill sidebar. The standalone Flashcard grammar quiz stays removed.

`GET /api/v1/learner/practice-drills/{mistakeId}?set=A|B` is the owner-scoped definition API. It
returns the mistake type/set, availability and a localized empty reason, a pronunciation payload or
an ordered list of multiple-choice questions plus `next_set`. The service is read-only and builds
content from structured mistake evidence and the existing `HistoricalResultSource` port; it
never calls an AI model, writes a grade/SRS state or consumes quota. No Flyway migration was added.

- **Pronunciation:** word/IPA/issue, a small curated minimal-pair bank, and a 2–3 word chunk taken
  from the source result transcript containing the target word (bank fallback when no transcript).
  The UI records the single word with the existing Check Pronunciation API, then offers short
  shadowing of the chunk. Shadowing word-match uses the browser Web Speech API already used by
  roleplay (matched-word count only); when recognition is unavailable or denied the approved
  listen → repeat → self-check fallback shows no fabricated score. Set B can select another word
  from a small sound family (for example think → three) with no invented old score.
- **Grammar:** deterministic minimal-contrast, error-surgery and rewrite questions. A small bank
  covers the present-perfect-with-finished-time pattern (including the mockup example and new
  contexts); otherwise the service derives questions from the original/corrected sentence. Sets A
  and B differ in question prompts/order and, when the bank applies, in sentences/contexts.
- **Vocabulary:** deterministic sentence-upgrade and context-clue questions from the structured
  original/suggested phrases. A small bank covers the mockup `very interesting → really rewarding`
  upgrade with new contexts; other pairs fall back to evidence-derived choices. Sets A and B differ.
- **UI:** `PracticeDrillPage`, `PronunciationDrill`, `PronunciationWordCheck`,
  `GrammarVocabularyDrill`, and the scoped `.practice-drill` token styles. Loading, empty, API error,
  completion, grammar/vocabulary set switching and mobile-dark states were covered by browser E2E.
  No new feature package or cross-feature guardrail edge was needed.

### K. H2 Revision 4.3 — Three-step pronunciation, chunk phoneme check and inline Flashcard practice

Owner-approved revision 4.2/4.3 mockups supersede the interaction details in section J. The 16
boards are in `mockups/englavox_h2_drill_revision4_mockups.html`; the behaviour contract is in
`mockups/H2_DRILL_REVISION4_FEEDBACK_NOTES.md`. No Flyway migration is required.

- **Pronunciation:** exactly three steps, in order: read the word, short shadowing, long
  shadowing. The optional minimal-pair warm-up is not rendered. Step 1 has a “Nghe mẫu” player,
  a live waveform, stop → replay → send-to-check / retake, and completes only after the existing
  Check Pronunciation result returns. The result stays visible on step 1 and the learner presses
  “Tiếp tục bước 2” to advance; the UI must not auto-advance when the result arrives. Short
  shadowing uses a new additive phrase check:
  `POST /api/v1/speaking/pronunciation-check/phrase` with transient audio plus text; the worker
  queue `phrase_check_queue` uses the existing WhisperX alignment and phoneme model to return per
  word transcript, IPA and phoneme segments. The UI shows the learner's transcript and IPA,
  reddens weak/mismatching IPA segments, and shows a transparent “Điểm khớp từ”. Long shadowing
  uses a 10–15 second `sample_answer` passage (or transcript excerpt fallback) and shows transcript
  plus word-match score, without IPA comparison. The learner's pronunciation issue is shown once,
  in the focus box, prefixed “Lỗi của bạn”; the duplicate note under the word-check controls is not
  rendered.
- **Shadowing target:** 80% word match is the target. Below 80% the step stays current, mismatches
  are red, and the learner can retry with nghe mẫu / thu lại or choose an explicit “Tiếp tục bước
  3” / “Hoàn thành bước 3” action. Continuing advances and marks the step complete even below
  80%; the low score is not presented as a pass and no SRS rating is applied automatically. The
  self-rating box at the bottom of the card remains available to record the card and skip the
  rest.
- **Self-rating:** `DrillRatingPanel` is at the bottom of the main card at every step, never in
  the right sidebar. It shows “Luyện lại sau X ngày” from the existing SRS next-interval preview
  and records through the existing `POST /api/v1/learner/srs/reviews`; FSRS scheduling is not
  changed and nothing is auto-rated. The panel offers Khó / Tốt / Dễ; the Lại (Again) option is
  intentionally not shown, although the API and scheduler still support rating 1. The same three
  options are used by the Flashcard fallback rating row. The explanatory example strip under the
  buttons is not rendered; only the buttons and the live status message remain.
- **Flashcard:** mistake cards embed the compact `PronunciationDrill`/`GrammarVocabularyDrill`
  inline. Answers stay hidden until the attempt; no “Luyện lỗi này” CTA is shown for inline
  mistakes. The compact exercise uses the shared drill styling and spans the full card content
  width (the compact grammar/vocabulary grid is single-column). Saved-phrase cards are unchanged;
  if drill data is unavailable the existing answer view remains with the CTA pointing to the
  type-specific drill page. The Flashcard sidebar no longer shows the schedule and legacy-migration
  explanation boxes.
- **Vocabulary:** banked upgrades keep a context and four choices. Unbanked upgrades return a
  `free_recall` question with a short blanked context, a non-answer hint, an `answer` and a
  placeholder; the UI compares the free-text entry, reveals the suggestion/nuance, then records
  the learner's own SRS rating. The old confusing “Cụm nào phù hợp với ý sau?” fallback is gone.
  The fallback context is trimmed to a short window around the original phrase, with ellipses
  when a sentence has been cut. Before the attempt, the UI shows a non-answer hint that names the
  original phrase and asks for the whole natural phrase, not a single word.
  When the evidence has no `original_sentence`, the service reads the learner's completed source
  result and uses the sentence from its transcript that contains the original phrase. If no such
  sentence exists, the drill stays unavailable rather than inventing context.
- **Grammar:** the audio “Nghe hai câu” action is removed; the deterministic A/B question sets
  remain.
- **Read-only boundaries:** drill definitions remain owner-scoped and read-only; only the existing
  SRS review endpoint writes review state. No runtime AI generation, new quota type, grading
  rubric change, provider change or new database migration. The phrase check is an additive AI
  scoring contract extension and is explicit in this section.
- **Frontend boundary:** `flashcard → practice` is an intentional allowlisted edge for the inline
  components. `scripts/check-architecture.mjs` remains the canonical allowlist.

---

## 3. Database Schema Summary (PostgreSQL)

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `users` | User identity, subscription tier, anti-abuse metadata | `id (UUID PK)`, `email (UNIQUE)`, `google_sub_id (UNIQUE)`, `role`, `is_banned`, `plan_type`, `plan_expires_at`, `paid_credits`, `trial_ends_at`, `device_fingerprint`, `signup_ip` |
| `daily_usage_quotas` | Per-day free tier usage counters | `id (BIGSERIAL PK)`, `user_id (FK)`, `usage_date`, `free_used_count`, `free_seconds_used`, `roleplay_used_count`, `UNIQUE(user_id, usage_date)` |
| `speaking_submissions` | Submission records, S3 keys, grading JSONB | `id (UUID PK)`, `user_id (FK)`, `ielts_part`, `question_text`, `audio_storage_key`, `duration_seconds`, `quota_source`, `is_refunded`, `status`, `overall_band`, `result_json (JSONB)` |
| `payment_orders` | VietQR checkout orders and idempotency keys | `id (UUID PK)`, `order_code (BIGINT UNIQUE)`, `user_id (FK)`, `package_code`, `amount_vnd`, `status`, `gateway_tx_id (UNIQUE)`, `paid_at` |
| `learner_profiles` | Per-learner goals and study preferences | `user_id (UUID PK/FK)`, `target_band`, `exam_date`, `daily_minutes`, `timezone`, `onboarding_status` |
| `vocab_notebooks` / `vocab_entries` | Learner vocabulary and optional legacy import references | UUID ids, `user_id`, `client_ref`, notebook/entry fields; unique `(user_id, client_ref)`; cascade from notebook |
| `flashcard_reviews` | Server SRS state keyed by vocabulary entry | `entry_id (UUID PK/FK)`, `known`, `again`, `streak`, `last_reviewed_at`, `due_at`; cascade from entry |
| `mock_sessions` | Mock-session composition and result references | UUID id, `user_id`, `client_ref`, `mode`, `status`, `questions (JSONB)`, `answers (JSONB)` |
| `roleplay_sessions` / `roleplay_messages` | Text roleplay history | Session metadata plus ordered `role`/`content` messages with a unique sequence per session |
| `learning_events` | Versioned product events | `event_name`, `schema_version`, `properties (JSONB)`, `occurred_at`, `received_at`; PII-free by contract |
| `mistake_reviews` | H2.5 FSRS memory state for normalized mistake cards | `mistake_id` PK/FK cascade, `user_id`, scheduler, difficulty, stability, reps, lapses, last_rating, last_reviewed_at, due_at, elapsed_days |
| `srs_review_logs` | Append-only audit of accepted SRS ratings | owner, opaque `card_type`/`card_id`, scheduler, rating, elapsed days, previous/next difficulty and stability, next interval, timestamps; no card text or PII |
| `learner_mistake_ingestions` | Marker that a completed result was normalized (including zero-mistake results) | `submission_id` PK/FK cascade, `user_id`, `ingested_at`; drives bounded historical backfill without re-processing empty results |
| `learner_mistakes` / `learner_mistake_occurrences` | H2 normalized speaking mistakes and their distinct source attempts | `user_id`, `type`, `normalized_key`, title/explanation, source submission/question/part, structured `evidence (JSONB)`, status, occurrence count and first/last seen; unique per user+key and per mistake+submission |

H2.1 adds `V7__learner_mistakes.sql`. The normalizer reads only the structured result contract
(pronunciation priority words and acoustic scores, grammar corrections, upgraded vocabulary). The
completed-grading callback calls mistake ingestion after persisting the grade; it runs in a
separate transaction and a normalization failure is logged without turning a completed grade into
a failed job. Re-processing the same submission is idempotent through the occurrence table. Source
submission rows cascade to their occurrences and mistakes. SRS scheduling tables and migration of
the existing flashcard state are separate H2 slices, not part of V7.

H2.2 adds `GET /api/v1/learner/mistakes/one-fix?source_job_id=<jobId>`. It considers only OPEN
mistakes that have an occurrence for that source attempt, then selects exactly one deterministically:
recurrence (occurrences) first, then pronunciation priority/type severity, then the lower
pronunciation score, then latest source time, then the normalized key. It returns explicit
`has_fix: false` when no eligible mistake exists; the why-copy is built from the stored structured
evidence and recurrence, not from free-form LLM prose. The endpoint is owner-scoped and adds no
schema change.

H2.4 adds the Sổ lỗi API: `GET /api/v1/learner/mistakes` (optional `type`, `status` defaulting to
`open`, `from`/`to` on last-seen time; `all` means no filter) returns owner-scoped items newest
first plus whole-account status counts that do not change with filters. `PATCH
/api/v1/learner/mistakes/{id}` accepts `open`, `resolved` or `ignored`; transitions clear the
unrelated timestamp, reopening clears both, and repeating the current status is idempotent. Unknown
ids or another user's mistake return 404. Both endpoints are authenticated and add no schema change.

Learning event names live in `LearningEventName` (learner/events/entity), not in a service-local
string set. The enum preserves every existing lowercase wire value exactly, rejects unknown names
and differently-cased input, and the service stores `wireName()` so the API, database and frontend
names remain unchanged.

H2.5 adds `V8__srs_fsrs5.sql` and `V9__srs_rating_integer.sql`. Saved phrases keep their
`flashcard_reviews` row and gain FSRS-5 memory columns; existing rows are backfilled in place so
`due_at`, `last_reviewed_at`, `known`, `again` and `streak` are unchanged. Stability is the existing
scheduled interval in days (so reviewing at the old due date keeps the same interval at 0.9
retention), difficulty is derived from the historical again ratio, reps/lapses keep the totals, and
the unknown last rating stays NULL. No card is copied or reset. Mistake cards use a separate
`mistake_reviews` row keyed by mistake id; a new row is created on the first rating and cascade
deletes with the mistake. Every accepted rating also appends to `srs_review_logs`.

The shared SRS API is `GET /api/v1/learner/srs/due` (source all|mistakes|phrases, mode due|all,
limit 1..100) and `POST /api/v1/learner/srs/reviews` (card_type, card_id, rating 1..4). The queue is
owner-scoped, contains only OPEN mistakes and all saved phrases, treats cards without FSRS state as
new/due now, and returns per-rating next-interval previews. The legacy vocabulary boolean review
endpoint remains and maps known=true to Good (3), known=false to Again (1), updating the same FSRS
state and audit log.

H2.7 uses the hybrid delivery recorded in GUIDELINE. UI-origin `feedback_viewed` and `fix_selected`
continue through `POST /api/v1/learner/events`. Server-side events go through
`LearningEventDomainListener`: the business service publishes a domain event inside its transaction,
the listener runs after commit, and `LearningEventRecorder` writes through the validated event
service in a `REQUIRES_NEW` transaction. This prevents an after-commit insert from joining the
already-completed business transaction. Event failures are logged and never affect grading,
scheduling or review responses. `srs_reviewed` comes from accepted SRS ratings. `retry_started`
comes from `/api/v1/speaking/submit` when the optional, owner-validated `retry_source_job_id` and
`retry_fix_id` form fields identify a linked mistake. On callback completion, `retry_completed` is
derived from the stored retry-start event plus the two results' scores; it is not emitted again if
an event for that retry already exists. Properties contain opaque IDs, type strings and numeric
deltas only.

H2.1 historical backfill is lazy and owner-scoped. `MistakeBackfillService` asks the
`HistoricalResultSource` port for one requested source attempt or a bounded batch of the current
user's completed results that lack an ingestion marker, then runs the same idempotent normalizer and
transactional ingestion used by callbacks. The one-fix endpoint backfills its source attempt; the
Sổ lỗi list and SRS queue backfill up to 20 recent results for the current user. There is no startup
scan across users. `V10__mistake_ingestion_markers.sql` records processed submissions, backfills
markers for existing occurrences, and prevents results with no structured mistakes from being
retried forever.

---

## 4. Infrastructure & Scaling Notes

- **Local Development:** Runs entirely on CPU (`WHISPER_MODEL=small.en`, `COMPUTE_TYPE=int8`) via `docker-compose.yml` (~8–15s per 2-minute audio).
- **Production GPU Scaling:** Package `ai-worker/Dockerfile` with CUDA runtime and deploy to serverless GPU platforms (RunPod Serverless / Modal) with `DEVICE=cuda` and `COMPUTE_TYPE=float16` (~1.5–2.5s per 2-minute audio).
- **Storage Migration:** Replace MinIO environment variables (`S3_ENDPOINT_URL`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`) with Cloudflare R2 credentials; no Java or Python code changes are required because both services use standard S3 clients.
