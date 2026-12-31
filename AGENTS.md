# AGENTS.md — AI Coding Agent Context & Operating Instructions

This repository implements an **IELTS Speaking Automated Grading Platform** using a hybrid architecture: a **Spring Boot (Java 17+)** core backend paired with an asynchronous **Python AI Worker** (`WhisperX` + `ONNX INT8 Phoneme` + `DeepSeek API`).

When reading, modifying, or extending this codebase, AI coding agents MUST follow the rules and architectural invariants documented below.

---

## 1. Repository Layout

```text
ielts-speaking-ai-project/
├── docker-compose.yml                  # Orchestrates Redis, MinIO (alpine/minio), and ai-worker
├── .env                                # Environment variables (DeepSeek, MinIO, JWT, Payment keys)
├── AGENTS.md                           # Agent context, invariants, and safe modification rules
├── ARCHITECTURE.md                     # End-to-end system design, data flows, and schemas
├── GUIDELINE.md                        # Coding standards, security conventions, and testing workflows
├── ai-worker/                          # Python asynchronous audio & LLM grading worker
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── audio_pipeline.py               # WhisperX alignment + ONNX INT8 GOP phoneme scoring
│   ├── deepseek_grader.py              # DeepSeek API client with Context Caching & IELTS rounding
│   └── worker.py                       # Redis BRPOP consumer, S3 downloader, HTTP callback emitter
└── backend-springboot/                 # Spring Boot 3.x REST API, IAM, Quota, and Payment engine
    ├── pom.xml
    └── src/main/
        ├── resources/
        │   ├── application.yml
        │   └── db/migration/
        │       └── V1__init_schema.sql # Flyway-managed PostgreSQL DDL (auto-applied on startup)
        └── java/com/ielts/speaking/
            ├── SpeakingGraderApplication.java
            ├── config/
            │   └── S3Config.java
            ├── controller/
            │   ├── AdminController.java
            │   ├── AuthController.java
            │   ├── InternalCallbackController.java
            │   ├── PaymentController.java
            │   ├── PaymentWebhookController.java
            │   └── SpeakingController.java
            ├── dto/
            │   └── GoogleAuthRequest.java
            ├── entity/
            │   ├── DailyUsageQuota.java
            │   ├── PaymentOrder.java
            │   ├── SpeakingSubmission.java
            │   └── User.java
            ├── repository/
            │   ├── PaymentOrderRepository.java
            │   ├── QuotaRepository.java
            │   ├── SpeakingSubmissionRepository.java
            │   └── UserRepository.java
            ├── security/
            │   ├── JwtAuthenticationFilter.java
            │   ├── JwtService.java
            │   ├── PayOsSignatureVerifier.java
            │   └── SecurityConfig.java
            └── service/
                ├── AudioDurationService.java
                ├── GoogleAuthService.java
                ├── InternalCallbackService.java
                ├── PaymentService.java
                └── SpeakingSubmissionService.java
```

---

## 2. Critical System Invariants (DO NOT BREAK)

1. **DeepSeek Context Caching Invariant (`ai-worker/deepseek_grader.py`):**
   - `SYSTEM_PROMPT` MUST remain 100% static across all requests. Never interpolate timestamps, user IDs, questions, or dynamic variables into `SYSTEM_PROMPT`. Dynamic data belongs exclusively in the `user` message JSON payload so DeepSeek's prefix cache hits consistently.
2. **Idempotent Quota & Payment Transitions (`QuotaRepository.java`, `PaymentOrderRepository.java`, `SpeakingSubmissionRepository.java`):**
   - All quota deductions, failure refunds, and payment order state transitions (`PENDING` -> `PAID`) rely on native PostgreSQL atomic `UPDATE` queries with `WHERE` guards. Never replace these with read-modify-write ORM patterns, as concurrent requests or webhook retries will cause race conditions.
3. **Timezone Alignment (`Asia/Ho_Chi_Minh`):**
   - Daily free quota resets are anchored to `ZoneId.of("Asia/Ho_Chi_Minh")`. Do not switch quota date calculations to `UTC` or `ZoneId.systemDefault()`.
4. **Server-Side Audio Duration Validation (`AudioDurationService.java`):**
   - Audio duration MUST be verified server-side via `ffprobe` (`65s` max for Free, `185s` max for Pro) before uploading to S3 or pushing to Redis. Never trust client-provided duration metadata.
5. **JWT Cookie Path & Rotation (`AuthController.java`, `JwtService.java`):**
   - Access tokens (`15m`) are sent via `Authorization: Bearer <token>`. Refresh tokens (`14d`) are stored in an `HttpOnly` cookie scoped to `/api/v1/auth` and tracked by `jti` in Redis (`refresh_jti:{jti}`) for single-use rotation.
6. **Language Convention:**
   - All source code, comments, exception messages, log lines, and `.md` documentation MUST be written strictly in **English**. The only exception is the instruction inside `SYSTEM_PROMPT` telling DeepSeek to output user-facing IELTS feedback explanations in Vietnamese.

---

## 3. Inter-Service Contracts

### Redis Queue Message (`speaking_jobs_queue`)
Pushed by `SpeakingSubmissionService` (`LPUSH`) and consumed by `worker.py` (`BRPOP`):
```json
{
  "job_id": "uuid-string",
  "user_id": "uuid-string",
  "ielts_part": "Part 1 | Part 2 | Part 3",
  "question": "string",
  "s3_key": "submissions/{userId}/{jobId}.mp3",
  "created_at": 1798475160
}
```

### Worker Internal Callback (`POST /api/v1/internal/submissions/{jobId}/callback`)
Authenticated via `X-Internal-Api-Key` header matching `app.internal.api-key`:
```json
{
  "status": "COMPLETED | FAILED",
  "overall_band": 6.5,
  "result": { ... },
  "error": "optional error message when status is FAILED"
}
```

---

## 4. Common Agent Tasks & Entry Points

- **Adding a new subscription package:** Update `PACKAGE_PRICES` and `applyPackageBenefits()` in `PaymentService.java`.
- **Adjusting IELTS grading rubric or JSON output fields:** Edit `SYSTEM_PROMPT` in `ai-worker/deepseek_grader.py` (keep it static) and verify `round_ielts_overall()` post-processing remains intact.
- **Changing audio scoring thresholds:** Edit `score < 65.0` and `top_mispronounced[:15]` in `ai-worker/audio_pipeline.py`.
- **Adding new protected REST endpoints:** Place user endpoints under `/api/v1/**` (authenticated automatically via `JwtAuthenticationFilter` with `@AuthenticationPrincipal UUID userId`) and admin endpoints under `/api/v1/admin/**` (protected by `hasRole("ADMIN")`).


---

## 5. Git Workflow Preference (Owner Instruction — 2026-12-30)

- **Small fixes / updates / chores (bug fixes, wording tweaks, small UI changes, docs, log entries):**
  the agent may open a feature branch, push it, open a Pull Request to `main`, and **merge it into
  `main` without waiting for the owner**. Report the result briefly afterwards (what merged, PR/commit).
- **New features or important changes (new module/endpoint/schema/payment/AI grading contract, UX
  redesigns, dependency upgrades):** still open a branch + PR first and **wait for the owner to
  review/approve** before merging.
- Always: never commit directly on `main`; merge through a PR; keep `.env` and secrets out of git.
- If unsure whether a change is "small" or "important", treat it as important and ask the owner.

### 5.1 Owner PR Review Gate (Owner Instruction — 2026-12-31)

- **Important features and changes require owner review before merge.** Examples: new
  modules/endpoints/tables/migrations, payment flow changes, AI provider or prompt-contract
  changes, quotas/limits, config/automation systems, major UX redesigns, dependency
  upgrades, security changes, and any other non-trivial behaviour change.
- **A request to implement is not approval to merge an important PR.** When the owner says
  "add…", "build…", "fix…", "continue…", or gives a numbered plan, the agent does the work,
  verifies it, opens the PR, and **leaves it open for owner review** if the change is
  important.
- **Only explicit merge approval authorises merging an important PR.** Merge it only after the
  owner explicitly approves the current PR head in the conversation (for example
  "merge it" / "approved") or via a GitHub review approval. If new commits are pushed after
  review, wait for fresh approval unless the owner explicitly said to merge once checks pass.
- **Docs-only and genuinely small changes may still auto-merge.** Per Section 5, PRs that
  are unambiguously docs-only (documentation, memory notes, comments) or small
  features/fixes/chores (copy or wording tweaks, small UI adjustments, minor bug fixes,
  small self-contained features with no schema, API-contract, quota, AI-behaviour,
  dependency or security impact) may be merged without waiting, then reported. Recent
  examples accepted under this exception: the pronunciation wording fix (#14) and the
  plain sample-answer text (#15).
- **When in doubt, wait.** If you cannot confidently classify a change as docs-only or
  small, treat it as important and leave the PR open.
- **Do not hide an auto-merged PR.** If an important PR was merged prematurely, report it,
  offer post-hoc review or a revert PR, and never silently rewrite `main`.

---

## 6. Goal Completion Standard (Owner Instruction — 2026-12-31)

This standard is **mandatory for every goal**, whether the owner asks to "set a goal for …"
or an agent proposes the goal itself. When creating a goal, the agent MUST automatically
include all of the following in the goal objective/acceptance criteria and MUST follow them:

1. **Zero side effects.** Do not change data, accounts, payments, settings, or external
   systems beyond what the task explicitly requires. Restore every test fixture; never touch
   the owner's real data. Report any unavoidable data change before making it.
2. **No regressions.** Existing features, API contracts, state machines, and business
   logic must keep working. Preserve backwards compatibility unless the task explicitly
   changes it, and prove the preservation with tests.
3. **100% UI parity.** Any screen or state whose UI changes must match the approved mockup
   exactly — layout, copy, spacing, colours, icons, mascot poses, and all visual states.
   Approximate or partially applied visual changes are not acceptable.
4. **Mandatory automated testing.** Every task needs automated tests plus browser/E2E
   verification where applicable: desktop + mobile, light + dark mode, keyboard/ARIA,
   reduced-motion, and loading/empty/error/success states as relevant. A task without
   reproducible verification evidence is not done.
5. **Sequential verification.** Finish and verify the current task successfully before
   starting the next one. Do not batch several unverified tasks together.
6. **100% verified completion.** A task — and the goal — may be marked complete only after
   every acceptance check passes with recorded evidence. If any check fails or remains
   unverified, keep the goal active (or blocked, when waiting on the owner) instead of
   claiming completion. Never report success for an unverified change.
7. **Owner review gate.** Every important new feature or change (for example new
   endpoints, migrations, payment flow, AI/prompt contracts, quotas/limits, config systems
   or major UX changes) must be delivered as an **open PR waiting for the owner's review**.
   "Implement", "add", "build", "fix" or "continue" is not approval to merge an important
   PR. Merge an important PR only after the owner explicitly approves the final PR head.
   **Docs-only changes and genuinely small features/fixes/chores may auto-merge under the
   Section 5 exception**, then be reported.

When the owner says "set a goal for …", the agent automatically adds this standard to the
goal and follows the order above unless the owner explicitly overrides it.
