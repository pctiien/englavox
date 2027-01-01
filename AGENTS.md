# AGENTS.md — AI Coding Agent Context & Operating Instructions

This repository implements an **IELTS Speaking Automated Grading Platform** using a hybrid architecture: a **Spring Boot (Java 17+)** core backend paired with an asynchronous **Python AI Worker** (`WhisperX` + `ONNX INT8 Phoneme` + `DeepSeek API`).

When reading, modifying, or extending this codebase, AI coding agents MUST follow the rules and architectural invariants documented below.

---

## 1. Repository Layout

```text
ielts-speaking-ai-project/
├── docker-compose.yml
├── .env
├── AGENTS.md
├── ARCHITECTURE.md
├── ARCHITECTURE_REFACTOR_PROPOSAL_2027.md
├── GUIDELINE.md
├── RUN_GUIDE.md
├── WORK_LOG.md
├── mockups/                              # owner-review UI mockups, notes and capture helper
├── scripts/
│   ├── seed.sh
│   └── check-architecture.mjs            # feature/shared boundary guardrail
├── ai-worker/                            # Python async audio + LLM grading worker
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── audio_pipeline.py
│   ├── deepseek_grader.py
│   └── worker.py
├── backend-springboot/                   # Spring Boot 3.x REST API
│   ├── pom.xml
│   └── src/
│       ├── main/resources/               # application.yml, Flyway db/migration (V1..V5)
│       ├── main/java/com/ielts/speaking/
│       │   ├── SpeakingGraderApplication.java
│       │   ├── shared/{config,security}  # OpenApi/S3 config; JWT/security + UserRole
│       │   ├── identity/{entity,repository}
│       │   ├── auth/{controller,service,dto}
│       │   ├── account/{controller,service,dto}
│       │   ├── quota/{entity,repository}
│       │   ├── billing/{controller,service,scheduler,security,entity,repository,dto}
│       │   ├── admin/{controller,dto}
│       │   ├── speaking/{controller,service,entity,repository,dto}
│       │   ├── roleplay/{controller,service,dto}   # stateless live AI runtime
│       │   └── learner/
│       │       ├── profile/{controller,service,repository,entity,dto}
│       │       ├── vocabulary/...                  # same controller/service/repository/entity/dto layers
│       │       ├── mock/...
│       │       ├── roleplay/...                    # text-only transcripts
│       │       ├── events/...
│       │       └── importer/{controller,service,dto}
│       └── test/java/com/ielts/speaking/   # tests mirror feature packages
└── frontend/                              # Next.js 14 App Router + React Query
    ├── package.json
    └── src/
        ├── app/                           # routes/layouts; feature routes are thin re-exports
        ├── features/                      # account admin auth billing dashboard flashcard history
        │                                  # landing learner mock practice roleplay speaking vocabulary
        │                                  # each feature owns components/, lib/ and api.ts as needed
        └── shared/                        # api, hooks, layout, lib, theme, types.ts, ui
```

`frontend/src/components` and `frontend/src/lib` no longer exist. Shared code must not import
features; cross-feature imports must stay inside the allowlists in
`scripts/check-architecture.mjs`. Run `node scripts/check-architecture.mjs` after moving code or
adding a feature dependency.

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
- **High-risk, side-effect-prone or extremely important changes (see §5.1):** still open a
  branch + PR first and **wait for the owner to review/approve** before merging.
- **Owner Instruction 2026-12-31:** ordinary new features and other changes that are isolated,
  fully verified and have no meaningful side-effect or regression risk may be auto-merged and
  reported. Only the critical cases in §5.1 require owner review.
- Always: never commit directly on `main`; merge through a PR; keep `.env` and secrets out of git.
- If unsure whether a change is "small" or "important", treat it as important and ask the owner.

### 5.1 Owner PR Review Gate (Owner Instruction — 2026-12-31, narrowed)

- **Owner review is required only for changes that can cause side effects, need careful
  re-testing, or are extremely important.** Examples:
  - authentication, JWT, permissions, security or privacy-sensitive data;
  - payments, refunds, subscriptions, pricing, credits, or quotas/limits that affect users;
  - database schema changes, migrations, or data that is hard to restore;
  - AI grading contracts, scoring rules, provider cost/behaviour changes, or prompt contracts
    that materially change results;
  - infrastructure, deployment, broad dependency upgrades, or large/architectural refactors.
- **Everything else may auto-merge after proper verification, then be reported:** docs-only
  changes, copy/UI tweaks, small fixes, ordinary new features that are isolated and low-risk,
  self-contained additions, and config changes with no effect on core flows/data. Still run
  the tests/checks required by Section 6 and report what merged (PR/commit).
- **A request to implement is not approval to merge a high-risk PR.** When the owner says
  "add…", "build…", "fix…", "continue…", or gives a numbered plan, do the work, verify it, open
  the PR, and **leave it open for owner review** if it is high-risk. Merge it only after the
  owner explicitly approves the current PR head in the conversation (for example
  "merge it" / "approved") or via a GitHub review approval. New commits after review need
  fresh approval unless the owner said to merge once checks pass.
- **When in doubt, treat it as high-risk.** If there is a realistic chance of side effects or
  regression to core flows, data, security or revenue, leave the PR open for owner review.
- **Never hide a premature merge.** If a high-risk PR was merged prematurely, report it, offer
  post-hoc review or a revert PR, and never silently rewrite `main`.

### 5.2 UI Impact Gate (Owner Instruction — 2027-01-01)

Before creating or starting any new goal, the agent MUST first analyse whether the goal needs UI
and record a UI-impact classification in the goal, backlog entry, or PR description:

- **None** — no user-visible UI change: backend, data, infrastructure, docs, or tests only.
- **Small** — minor changes inside existing screens and approved patterns: copy, spacing,
  loading/empty/error states, or a small control; no new screen, modal, navigation flow, or
  materially new interaction model.
- **Large** — any new screen, modal, or navigation flow, a meaningful redesign, or multiple/
  material UI changes across screens or states.

Rules for Large UI:

- Send the owner UI mockups (desktop and mobile; relevant light/dark and loading/empty/error/
  success states) and obtain **explicit approval before coding**.
- Do not create a Large-UI goal, or start its UI implementation, before that approval. A request
  to "add", "build", or "continue" is not UI design approval.
- If a goal is split, non-UI foundation work may proceed only when it adds no new UI; its
  Large-UI slices remain gated and need their own approved mockups.
- If the UI-impact classification is uncertain, treat it as Large and ask the owner.
- Record the classification in the goal or PR (for example, "UI impact: none — data/API only").
  For concepts already covered by a previously approved mockup, reference that approval.
- None and Small goals still follow Section 6 (UI parity, testing, and owner review).

This gate applies to every goal created from 2027-01-01 onward and overrides any earlier assumption
that a request to implement is sufficient for UI work.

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
7. **Owner review gate.** Only changes that can cause side effects, need careful re-testing,
   or are extremely important (for example auth/security, payments/refunds, user-affecting
   quotas/limits, schema/data migrations, AI grading or prompt contracts, broad dependency/
   infrastructure changes) must be delivered as an **open PR waiting for the owner's review**.
   For those, "implement", "add", "build", "fix" or "continue" is not approval to merge; merge
   only after the owner explicitly approves the final PR head. **All other changes may be
   auto-merged after verification and reported.** When in doubt about side-effect/regression
   risk, treat it as high-risk and wait.

The UI-impact classification and any required mockup approval (§5.2) are preconditions for
starting any goal.

When the owner says "set a goal for …", the agent automatically adds this standard to the
goal and follows the order above unless the owner explicitly overrides it.
