# IELTS Speaking AI Platform — Project Requirements & Completion Roadmap

> **Next wave (2027):** Product research and the prioritized five-direction backlog are in
> [IELTS_COACH_RESEARCH_2027.md](./IELTS_COACH_RESEARCH_2027.md) and
> [IELTS_COACH_BACKLOG_2027.md](./IELTS_COACH_BACKLOG_2027.md). They are proposals, not shipped
> scope; schema, quota/pricing and privacy items still require owner approval.

## Phase 1: Core AI & Grading Pipeline (Local MVP)
- [x] **Audio Transcription & Word Alignment:** Integrate `WhisperX` (`whisper-large-v3-turbo` / `small.en` INT8) with VAD and phoneme forced alignment to extract exact word timestamps, WPM, and pause durations (`>= 1.0s`).
- [x] **Pronunciation Scoring (GOP):** Integrate commercial-safe ONNX INT8 phoneme model (`vksbhandary/pronunciation-en`) with `g2p_en` to score word/phoneme pronunciation (0–100) and detect mispronounced phonemes.
- [x] **LLM Rubric Grading & Prompt Optimization:** Design static `SYSTEM_PROMPT` adhering to IELTS Band Descriptors (FC, LR, GRA, PR) optimized for **DeepSeek Context Caching** (reducing input token costs by up to 90%).
- [x] **Structured Output & Score Calibration:** Enforce strict JSON schema output from DeepSeek API and apply deterministic IELTS overall band rounding (`.25` -> `.5`, `.75` -> `.0`) in post-processing.

---

## Phase 2: Asynchronous Worker & Storage Infrastructure
- [x] **Message Queue Setup:** Configure **Redis** (`speaking_jobs_queue` + Dead Letter Queue) for non-blocking asynchronous job execution and real-time job status caching (`job_status:{jobId}`).
- [x] **S3-Compatible Object Storage:** Set up **MinIO** with automatic bucket provisioning (`minio-init`) for local development and S3/Cloudflare R2 compatibility for production.
- [x] **Containerized Deployment:** Create `Dockerfile` and `docker-compose.yml` orchestrating Redis, MinIO, and the Python AI Worker with persistent Hugging Face/Torch model volume caches.
- [x] **Internal Worker Callback API:** Implement secured callback endpoint (`POST /api/v1/internal/submissions/{jobId}/callback` via `X-Internal-Api-Key`) to save final grading results to PostgreSQL and trigger automatic quota/credit refunds on failure.

> **Note:** Implementation lives in `ai-worker/worker.py` (`notify_backend_callback`) and `InternalCallbackController` / `InternalCallbackService`.

---

## Phase 3: Backend Core, IAM & Freemium Quota Engine (Spring Boot)
- [x] **Database Schema & JPA Entities:** Design PostgreSQL schema and Hibernate 6 entities (`users`, `daily_usage_quotas`, `speaking_submissions` with `JSONB`, and `payment_orders`).
- [x] **Google OAuth 2.0 & Anti-Abuse Guard:** Implement Google ID token verification (`GoogleAuthService`) with `device_fingerprint` and `signup_ip` tracking to cap free trial eligibility (`3 days`) at 2 accounts per device/IP.
- [x] **Stateless JWT Security & RBAC:** Implement `Spring Security` with short-lived Access Tokens (`15m`), single-use rotating Refresh Tokens (`14d` via `HttpOnly` cookie), instant Redis ban revocation, and `ROLE_ADMIN` endpoints (`AdminController`).
- [x] **Server-Side Duration Enforcement:** Integrate `ffprobe` (`AudioDurationService`) to verify actual audio file duration (max `60s` for Free, `180s` for Pro) before queuing.
- [x] **Atomic Quota & Credit Deduction:** Implement PostgreSQL native atomic `UPDATE` queries (`QuotaRepository`) synced to `Asia/Ho_Chi_Minh` timezone to prevent concurrent race conditions, plus idempotent refund locks.
- [x] **Submission & History Endpoints:** Expose `POST /api/v1/speaking/submit`, `GET /api/v1/speaking/status/{jobId}`, and `GET /api/v1/speaking/history`.

---

## Phase 4: Automated Payment & Monetization (VietQR)
- [x] **Payment Order Creation:** Implement `POST /api/v1/payments/create-order` and `GET /api/v1/payments/orders/{orderCode}/status` supporting `CREDIT_10`, `CREDIT_30`, and `PRO_MONTHLY` packages with VietQR image generation.
- [x] **SePay Webhook Integration:** Implement `POST /api/v1/webhooks/sepay` authenticated via `Authorization: Apikey` header to parse transfer notes (`IELTS<orderCode>`).
- [x] **PayOS HMAC-SHA256 Verifier & Webhook:** Implement canonical alphabetical key sorting and constant-time HMAC-SHA256 verification (`PayOsSignatureVerifier`) for `POST /api/v1/webhooks/payos`.
- [x] **Idempotent Fulfillment:** Enforce atomic `PENDING` -> `PAID` database transitions so credits or 30-day Pro extensions are granted strictly once per transaction.

---

## Phase 5: Frontend Web Application

**Approved design:** see `PHASE5_UI_UX_SPEC.md` (S1–S10, design tokens, components,
API mapping, error states) and `mockups/index.html` (visual mockups).

Stack: Next.js 14 (App Router) + TypeScript + Tailwind CSS; React Query for polling;
Google Identity Services + HttpOnly refresh cookie; green · white · amber palette;
stroke-style SVG icon set (no emoji); animated brand illustrations in empty areas
(floating English letters, IPA chips, waveform, pulse rings, shimmer skeletons).

- [x] **App shell & navigation:** Sidebar (brand block, grouped nav with micro-labels,
  stroke SVG icons, active green pill + left bar, quota card, account row) + responsive
  icon rail below 1024px; top bar with breadcrumb and account chip. (S1 landing, S2 login, S3 dashboard,
  S10 account routes wired.)
- [x] **Authentication & Session Management:** Google Sign-In UI (GSI) + device
  fingerprint; `POST /api/v1/auth/google`; silent `POST /api/v1/auth/refresh` on 401;
  logout; `JWT_COOKIE_SECURE` aware.
- [x] **Browser Audio Recorder:** MediaRecorder + Web Audio waveform, live countdown
  (65s Free / 185s Pro, min 3s), auto-submit ("hands-free"), preview before submit.
- [x] **Real-Time Grading Progress & Results UI:** 2-second polling
  (`PENDING` -> `PROCESSING_AUDIO` -> `GRADING_LLM` -> `COMPLETED`), step stepper,
  result panel: overall band ring, 4 criterion chips, tabs `Tiêu chí` / `Bài nói` /
  `AI sửa`, color-coded transcript with mispronounced words (<65 red, 65–84 amber,
  >=85 green) + IPA, grammar corrections, upgraded vocabulary, priority pronunciation
  words, sample answer + TTS playback, `Nói lại` / `Xong`.
- [x] **Mock test flow:** config modal (mode Full/Part 1/Part 2/Part 2+3, question
  count, voice, timer), guided runner (hide question, per-question countdown,
  Part 2 prep + talk timers), aggregate score report.
- [x] **History:** `GET /api/v1/speaking/history`, filters, expandable item reusing the
  result panel; client-side heatmap + streak from history dates.
- [x] **Pricing & Payment QR checkout:** package cards (`CREDIT_10`, `CREDIT_30`,
  `PRO_MONTHLY`) -> `POST /api/v1/payments/create-order` -> dedicated checkout page
  (`/checkout/:orderCode`, spec S9b): QR image, copyable bank / account / amount /
  transfer note (`IELTS<orderCode>`), "đang chờ tiền về" spinner, 3s polling of
  `/orders/{orderCode}/status`, paid / expired states, support links.
- [x] **Account:** plan / trial / credits display, logout.
- [x] **Motion & empty states:** animated brand decorations and illustration empty
  states / shimmer loaders on all blank regions (see spec §6 motion policy).
- [x] **Responsive (mandatory, web-first):** sidebar -> 84px icon rail below 1024px
  (no bottom nav), split views stack to 1 column, grids 4/3 -> 2 -> 1 at narrow
  widths, modals become sheets on narrow screens, no horizontal overflow, touch
  targets >=44px; verify at 360/768/1024/1280px.
- [x] **Payment checkout fields (backend):** `POST /api/v1/payments/create-order` should
  return bank display name, account number, account holder, and the package's effect on
  the user's plan expiry (e.g. `Còn 29 → 59 ngày, dùng đến 25-02-2027`) — currently only
  `vietqr_url` contains bank/account and expiry must be computed client-side.
- [x] **Account endpoint (backend):** `GET /api/v1/me` returning role, `plan_type`,
  `plan_expires_at`, `paid_credits`, `trial_ends_at` and today's quota
  (`free_used_count` / limit) for the dashboard, sidebar and account screen.
- [x] **Seed data for demos:** add a few sample submissions across different dates so
  history, heatmap and streak have data to render.

> **Backend note (Phase 4):** Order creation, VietQR URL, SePay (`/api/v1/webhooks/sepay`)
> and PayOS (`/api/v1/webhooks/payos`) webhooks, and idempotent fulfillment are
> implemented in `PaymentController`, `PaymentWebhookController`, `PaymentService`, and
> `PayOsSignatureVerifier`.

> **Backend/data work still needed for Phase 5** (beyond UI; see spec §9):
> - `GET /api/v1/me` — account profile, plan/trial/credits and today's quota (dashboard + account + sidebar).
> - Question bank (`questions` table + endpoint) — practice/mock currently take `question` from the client.
> - Multi-level sample answers (e.g. 6.0 / 7.0 / 8.0) — DeepSeek currently returns one `sample_answer`.
> - Structured phoneme/sound breakdown from the worker (currently `detected_phonemes` is text).
> - Optional: examiner TTS voices (v1 can use Web Speech API), progress/streak aggregation on the server.
> - Seed data already covers test users/submissions/payment orders; add more sample submissions if needed for history/heatmap demos.
> - Payment checkout fields: return bank display name, account number, account holder
>   and the package's effect on the user's expiry in `create-order` (currently only
>   `vietqr_url` contains bank/account, and expiry projection must be computed client-side).

---

## Phase 6: Production Deployment & Operations (Go-Live)
- [ ] **Cloud Storage Migration:** Switch S3 endpoint credentials from local MinIO to **Cloudflare R2** (zero egress fees) with a 30-day lifecycle rule to auto-delete old user recordings.
- [ ] **GPU Worker Scaling:** Deploy the Python AI Worker container to **RunPod Serverless** or **Modal** (NVIDIA T4 / RTX A4000) to reduce 2-minute audio inference latency from ~12s to <2.5s.
- [ ] **Production Security Hardening:** Enable `JWT_COOKIE_SECURE=true` over HTTPS, restrict CORS origins to the production domain, and configure rate limiting on auth/submission endpoints.
- [ ] **Monitoring & Alerting:** Set up Dead Letter Queue (`speaking_jobs_dead_letter`) alerts, DeepSeek API billing thresholds, and automated PostgreSQL backups.
