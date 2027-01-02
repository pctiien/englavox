# GUIDELINE.md — Engineering Standards & Development Workflow

## 1. Codebase Conventions

### General
- **Strict English Policy:** Write all identifiers, comments, commit messages, exception texts, log statements, and documentation files in **English**.
- **Configuration via Environment Variables:** Never hardcode API keys, database passwords, JWT secrets, or S3 credentials. Always bind via `${ENV_VAR:default}` in `application.yml` and `os.environ.get(...)` in Python.

### Java / Spring Boot (`backend-springboot/`)
- **Java Version:** Java 17+ (use `record` types for immutable DTOs and internal value objects, and switch expressions where appropriate).
- **Transaction Boundaries:** Annotate all multi-step database mutations (quota deduction, submission creation, webhook fulfillment, callback refunds) with `@Transactional`.
- **Concurrency Safety:** Always use atomic native SQL `UPDATE` statements (`@Modifying @Query`) for counters and state transitions rather than optimistic/pessimistic entity locking when handling high-concurrency endpoints or webhooks.
- **Security Principals:** Protected controllers must inject `@AuthenticationPrincipal UUID userId` directly from `SecurityContextHolder`—never accept `userId` as a request parameter or untrusted header.
- **Feature-first structure:** Put backend modules under `com.ielts.speaking.<feature>` with per-feature `controller`, `service`, `repository`, `entity` and `dto` subpackages. All backend and frontend modules now follow the feature-first layout (Phases 1-4). `UserRole` lives in `shared.security` and `PlanType` in `identity.entity` so shared code stays feature-free and the backend feature graph is acyclic. Frontend page components live under `src/features/<feature>/components`, feature libraries under `lib/`, and route files in `src/app` are thin re-exports. Frontend API helpers live in `src/shared/api/client.ts` and per-feature `src/features/<feature>/api.ts` modules. The approved target tree and phase history are in `ARCHITECTURE_REFACTOR_PROPOSAL_2027.md`.
- **Architecture boundaries:** shared code must not import features; features must not import app code or another feature's controller; cross-feature imports are limited to the allowlists in `scripts/check-architecture.mjs`. Run `node scripts/check-architecture.mjs` after moving code or adding a feature dependency. An intentional new edge requires owner approval and an allowlist update.
- **Recording deletion:** deleting a voice recording removes only the S3 object and clears `speaking_submissions.audio_storage_key`; never delete or mutate the speaking submission, grade, feedback or payment records.
- **One-fix selection (H2.2):** choose at most one OPEN mistake from the source attempt with a documented deterministic order — recurrence, then pronunciation priority/type severity, then lower pronunciation score, then latest source time, then normalized key. Return an explicit no-fix response when none qualifies; never let the recommendation block the graded result or choose an item with an opaque model.
- **H2 event implementation:** server-side domain events are emitted after commit through `LearningEventRecorder` (`REQUIRES_NEW`) and the validated `LearningEventService`; failures are logged and must never block the business flow. Retry metadata on submit is optional but must be owner-validated and linked to the source attempt's mistake; duplicate retry completions must not emit duplicate events. Use opaque IDs/type strings/numeric deltas only.
- **H2 event delivery (hybrid, owner-approved):** `feedback_viewed` and `fix_selected` are UI-origin events sent through the existing `POST /api/v1/learner/events`; `retry_started`, `retry_completed` and `srs_reviewed` are emitted server-side after the domain transaction commits through the same backend event service. Do not add a message broker or an asynchronous processing pipeline for H2.
- **Mistake bank (H2.4):** list mistakes owner-scoped, default to OPEN and newest first, apply type/status/date filters to the list but keep counts whole-account, and allow resolve/ignore/reopen. Every row provides a direct “Luyện lỗi này” path to focused retry (frontend slice).
- **Learning event taxonomy:** valid event names are enum constants in `LearningEventName`; never add or accept ad-hoc strings. Preserve lowercase wire values exactly because they are stored and consumed by frontend clients.
- **Historical mistake backfill (H2.1):** backfill only the requesting user's completed results, on demand, through the same normalizer/ingestion and ingestion markers. Never run a global startup scan over all users; keep the operation idempotent and bounded so one-fix, Sổ lỗi and the SRS queue can see pre-H2 results without changing grades or source data.
- **H2 frontend roles:** keep Sổ lỗi as the full mistake library/management view (filters, status, source links) and Flashcard as the daily due-review session; do not remove the Sổ lỗi list in favour of the queue. In revision 4.3, a Flashcard mistake card renders the practice inline, keeps the answer hidden until the attempt, has no “Luyện lỗi này” CTA when the drill renders inline, and uses the bottom rating box as the SRS review. When the drill cannot be built, the fallback card keeps a “Luyện lỗi này” CTA pointing to `/practice?drill=<mistakeId>&set=A`, never directly to the speaking retry. Saved-phrase cards keep their existing behaviour. Do not render the legacy “Từ câu hỏi” box or the “FSRS-5 · mục tiêu 90%” chip on Flashcard cards. The self-rating row exposes Khó/Tốt/Dễ only; do not show the Again option in the UI. Use the mockup alert-triangle icon for Sổ lỗi links and the mockup type-chip colours (pronunciation purple, grammar blue, vocabulary orange). Flashcard has no standalone grammar quiz; grammar practice lives in the type-specific drill flow. The default “Luyện lỗi này” path is `/practice?drill=<mistakeId>`; the full-answer `/practice?retry=...` path is secondary.
- **H2 revision 4.3 practice drills:** route pronunciation, grammar and vocabulary mistakes to `/practice?drill=<mistakeId>&set=A|B` or render the same practice inline on a Flashcard mistake. Build drills deterministically from structured mistake evidence plus the small curated bank; do not call an AI model at drill time, write a grade/SRS state, consume quota or add a migration. For a vocabulary upgrade with no stored `original_sentence`, reuse the sentence containing the original phrase from the learner's completed transcript; if no matching sentence exists, keep the drill unavailable rather than inventing context. Trim a long fallback context to a short window around the original phrase, and show a non-answer hint that names the original phrase and asks for the whole phrase, not a single word. Pronunciation has exactly three steps: read the word (with “Nghe mẫu”), short shadowing, long shadowing; no minimal-pair step. Step 1 records with a live waveform and requires stop → replay → send/retake, never auto-sending on stop. After the word check returns, keep the phoneme result visible and require an explicit “Tiếp tục bước 2” action; never auto-advance on result. Show the learner's pronunciation issue once, in the focus box, prefixed “Lỗi của bạn”; do not repeat it under the word-check controls. Short shadowing uses `POST /api/v1/speaking/pronunciation-check/phrase` for transcript, IPA and phoneme segments; show red IPA mismatches and a transparent “Điểm khớp từ”, never call word match phoneme accuracy. Long shadowing uses a 10–15 second `sample_answer` (transcript fallback), shows transcript + word-match score without IPA. 80% word match is the target; below 80%, keep the step current, show nghe mẫu/thu lại and an explicit continue action, and leave the bottom self-rating box available. Choosing continue advances and marks the step complete even below 80%, without auto-rating. Keep the rating box at the bottom of the main card at every step, using the existing SRS next-interval and review APIs; never move it into the right sidebar or auto-rate. Do not render the explanatory rating example strip or the Flashcard sidebar schedule/legacy-migration boxes. Remove minimal-pair, the two obsolete pronunciation note boxes, and the grammar “Nghe hai câu” action. The phrase check is an additive AI worker/API contract, not a rubric or DeepSeek prompt change. Keep the full-answer retry as a secondary option only.
- **SRS (H2.5):** use the shared FSRS-5 scheduler with frozen 19 default weights, short-term updates enabled and 0.9 target retention; never silently substitute SM-2 or change weights. One owner-scoped due queue covers OPEN mistakes and all saved phrases, new cards are due immediately, and every card carries source context plus server-computed next-interval previews. The SRS API and scheduler use ratings 1 Again, 2 Hard, 3 Good, 4 Easy; the Flashcard and drill self-rating UI exposes only Khó (2), Tốt (3) and Dễ (4), and never auto-rates. Existing saved-phrase rows are migrated in place (no copies, due dates/history preserved); legacy known=true/false maps to 3/1. Resolved/ignored mistakes never enter the queue, and reopening restores them.
- **SRS review logs:** keep `srs_review_logs` append-only with opaque card ids and scheduler fields only; never add transcripts, audio URLs or question text.
- **Mistake normalization (H2.1):** derive normalized mistakes only from the structured grading result contract — pronunciation priority words/acoustic scores, grammar corrections and upgraded vocabulary. Never parse free-form LLM feedback prose in the UI. Keep ingestion idempotent per mistake and source submission (occurrence uniqueness), load it in an isolated transaction so normalization failure cannot fail a completed grade, and never mutate the grading prompt, rubric or worker contract.
- **Privacy is read-only:** `/account/data` shows learning-data counts and a separate recordings section; do not add learning-data export or delete-learning-data controls in H1b. The recordings list shows the speaking question, part and available band, and the play control carries a circular progress ring while playing or paused. Deleting a recording removes only its audio file.
- **Roleplay transcript rendering:** roleplay detail and the call-room transcript show the last 8 messages by default with a “Xem tin nhắn cũ hơn” control that loads older messages in 8-message chunks. Never truncate the stored messages or the AI reply context for this; the AI context remains `ROLEPLAY_HISTORY_LIMIT` (24).
- **Audio availability:** existing history and practice audio controls must check `has_audio`; `ResultPanel` must hide its audio bar when `hasAudio === false`. Roleplay transcripts stay text-only.

### Python AI Worker (`ai-worker/`)
- **Model Lifecycle:** Initialize heavy ML models (`WhisperX`, alignment model, `ONNX Runtime` session, `G2p`) once at worker startup inside `IELTSAudioAnalyzer.__init__`. Never instantiate models inside per-job functions.
- **Temp File Cleanup:** Always wrap temporary audio downloads in `try ... finally` blocks to delete local disk files (`os.remove`) immediately after inference, preventing disk exhaustion.
- **Token Economy:** Filter `mispronounced_words` to at most the 15 lowest-scoring words (`score < 65.0`) and strip full word-level timestamp arrays before sending payloads to DeepSeek API.

---

## 2. Security & Compliance Checklist

- [ ] **JWT Secret Strength:** Ensure `JWT_SECRET` in production is a cryptographically random Base64 string of at least 256 bits (32+ bytes).
- [ ] **HTTPS Cookies:** Set `JWT_COOKIE_SECURE=true` in production so `refresh_token` cookies are transmitted exclusively over TLS.
- [ ] **CORS Restriction:** Replace `allowedOriginPatterns(List.of("*"))` in `SecurityConfig.java` with the exact production frontend origin(s) before go-live.
- [ ] **Internal Endpoint Isolation:** Keep `INTERNAL_API_KEY` secret and restrict network access to `/api/v1/internal/**` to internal VPC/Docker networks if possible.
- [ ] **Webhook Signature Verification:** Never disable `PayOsSignatureVerifier` or SePay `Apikey` header checks in production environments.
- [ ] **Open-Source Licensing:** Maintain commercial-safe dependencies (`WhisperX` BSD-4, `faster-whisper` MIT, `vksbhandary/pronunciation-en` Apache-2.0). Avoid introducing `AGPL-3.0` models into proprietary deployments.

---

## 3. Local Development & Testing Workflow

### Step 1: Start Infrastructure & AI Worker
```bash
cp .env.example .env  # Fill in DEEPSEEK_API_KEY
docker compose up -d --build
docker compose logs -f ai-worker
```
Wait until `[Worker] Listening on queue 'speaking_jobs_queue'...` appears in the logs.

### Step 2: Start PostgreSQL & Spring Boot Backend
PostgreSQL is provided by `docker-compose.yml` (`docker compose up -d` also starts it).
Flyway applies the schema automatically when the backend starts:
```bash
source .env.sh
cd backend-springboot
./mvnw spring-boot:run
```
(Or use `mvn` if Maven is installed on your PATH.)

### Step 3: End-to-End Smoke Test
1. **Authenticate:** `POST /api/v1/auth/google` with a valid Google ID token to receive `access_token` and the `refresh_token` cookie.
2. **Submit Audio:** `POST /api/v1/speaking/submit` (`multipart/form-data` with `audio`, `ielts_part=Part 1`, `question=Do you like music?` and `Authorization: Bearer <access_token>`).
3. **Poll Status:** `GET /api/v1/speaking/status/{jobId}` every 2 seconds until `status` transitions from `PENDING` -> `PROCESSING_AUDIO` -> `GRADING_LLM` -> `COMPLETED`.
4. **Verify Persistence:** Query `GET /api/v1/speaking/history` to confirm the worker callback persisted `overall_band` and `result_json` into PostgreSQL.

---

## 4. Pull Request & Modification Guidelines for Agents

When submitting changes to this repository:
1. **Preserve API Contracts:** Any change to the Redis job payload or the Internal Callback JSON must be updated simultaneously in both `backend-springboot` and `ai-worker`.
2. **Schema Changes:** Add a new Flyway migration under
   `src/main/resources/db/migration/` (e.g. `V2__add_column.sql`) alongside any
   modifications to JPA `@Entity` classes. Never edit an already-applied migration;
   Flyway validates checksums on startup.
3. **Update Documentation:** If adding new endpoints, environment variables, or third-party integrations, update `AGENTS.md`, `ARCHITECTURE.md`, and `GUIDELINE.md` in the same change set.
