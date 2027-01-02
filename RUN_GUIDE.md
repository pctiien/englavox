# RUN_GUIDE.md — How to Run & Test This Project Locally

This guide covers running the full stack locally: infrastructure, Spring Boot backend,
and the Python AI worker, plus how to exercise the API with the Postman collection.

---

## 1. Prerequisites

- **Docker Desktop** (for Redis, MinIO and the AI worker)
- **PostgreSQL** — provided by `docker-compose.yml` (`postgres:16-alpine`, database `ielts_speaking`)
- **JDK 17–24** (e.g. JDK 21) — *Lombok does not run on JDK 27*
- **Maven** — not required to be installed: use the bundled wrapper `./mvnw`
- **`ffprobe`** — a macOS (arm64) binary is bundled in `bin/ffprobe`; no FFmpeg install needed
- **python3 / docker** for the AI worker (via docker compose)

### One-time shell setup

Docker and other tools work out of the box, but this Mac has two quirks:
the default JDK is 27 (Lombok fails) and `mvn`/`ffprobe` are not installed.
Source the helper script and use the Maven wrapper:

```bash
cd /Users/macbookcuatien/Documents/Coding/ielts-speaking-ai-project
source .env.sh          # switches to JDK 21 and puts bin/ffprobe on PATH

cd backend-springboot
./mvnw -version         # Maven wrapper (3.9.9)
```

`source .env.sh` prints the selected `JAVA_HOME` and `ffprobe` path so you can
confirm both are set. It is safe to source in every new shell.

Verify (after sourcing):

```bash
java -version           # should be 21.x after .env.sh
./mvnw -version
ffprobe -version
docker --version
```

> If you prefer not to use the wrapper, install Maven yourself
> (`brew install maven`) and run `mvn` directly — the commands below use `./mvnw`
> for convenience but are identical otherwise.

---

## 2. Environment Variables

```bash
cp .env.example .env
```

Fill in the values you need. Minimum for a local run:

| Variable | Purpose | Local default |
| :--- | :--- | :--- |
| `DEEPSEEK_API_KEY` | DeepSeek API key — used by the AI worker for grading and by the Spring backend for Live AI Roleplay replies | required |
| `ROLEPLAY_SCENARIOS_PATH` | Optional override for the roleplay scenario config (`classpath:`, `file:` or URL) | `classpath:roleplay/scenarios.json` |
| `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` / `MINIO_BUCKET` | Local S3 | `minioadmin` / `minioadmin123` / `ielts-speaking-audio` |
| `DATABASE_URL` / `DATABASE_USERNAME` / `DATABASE_PASSWORD` | PostgreSQL | `jdbc:postgresql://localhost:5432/ielts_speaking` / `postgres` / `postgres` |
| `JWT_SECRET` | HS256 signing key (32+ chars) | dev placeholder |
| `INTERNAL_API_KEY` | Worker -> backend callback auth | dev placeholder |
| `GOOGLE_CLIENT_ID` | Google ID token audience check | your OAuth client id |
| `SEPAY_API_KEY` | SePay webhook `Authorization: Apikey` value | any test value |
| `PAYOS_CHECKSUM_KEY` | PayOS HMAC key | any test value |
| `VIETQR_BANK_CODE` / `VIETQR_ACCOUNT_NUMBER` / `VIETQR_ACCOUNT_NAME` | VietQR image | generic placeholders |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origins | `http://localhost:3000,http://localhost:5173` |

---

## 3. Start Infrastructure + AI Worker

```bash
cp .env.example .env           # fill in DEEPSEEK_API_KEY
docker compose up -d --build
docker compose logs -f ai-worker
```

Wait for:

```text
[Worker] Listening on queue 'speaking_jobs_queue'...
```

Services: Redis `localhost:6379`, MinIO API `localhost:9000`, MinIO console `localhost:9001`.

> **MinIO image note:** the official `minio/minio` and `minio/mc` images are no
> longer published on Docker Hub, so compose uses `alpine/minio:latest-release`
> and runs it as root (`user: "0:0"`) so the named volume is writable. There is
> no `minio-init` service; the **backend creates the bucket on startup**.
>
> The worker calls back to the backend at `BACKEND_CALLBACK_BASE_URL` (default
> `http://host.docker.internal:8080`). On Linux the `extra_hosts` entry in
> `docker-compose.yml` maps it to the host gateway.

---

## 4. Prepare PostgreSQL

PostgreSQL is part of `docker-compose.yml` (`postgres:16-alpine`, container
`ielts_postgres`, host port `5432`, database `ielts_speaking`), so step 3 already
started it. The database is created empty — **Flyway creates the tables automatically**
when the backend starts.

If you prefer to use your own PostgreSQL instead, stop the compose service and point
`DATABASE_URL`/`DATABASE_USERNAME`/`DATABASE_PASSWORD` in `.env` at it.

> **Schema is managed by Flyway.** Migrations live in
> `backend-springboot/src/main/resources/db/migration/` and run automatically when the
> backend starts (controlled by `spring.flyway.*` in `application.yml`). No manual
> `psql -f schema.sql` step is needed; `backend-springboot/schema.sql` is now just a
> reference and is not executed.

### Seed test data (local development only)

The repo ships an idempotent seed migration:
`backend-springboot/src/main/resources/db/seed/R__seed_test_data.sql`.
It inserts 4 users, quotas, submissions, and payment orders:

| Email | Role / state | Use |
| :--- | :--- | :--- |
| `admin@test.ielts` | `ADMIN` | `/api/v1/admin/**` endpoints |
| `pro@test.ielts` | `PRO_MONTHLY`, 30 credits | Pro limits, paid credits |
| `free@test.ielts` | `FREE`, trial active, 1/3 quota used today | free quota flow |
| `banned@test.ielts` | banned | JWT revocation check |

Two ways to load it:

**Option A — automatic via Flyway.** Set this in `.env` (already added there) and
restart the backend; Flyway applies the schema + seed on startup:

```bash
APP_SEED_LOCATIONS=classpath:db/migration,classpath:db/seed
```

**Option B — manual one-liner.** With the compose Postgres running:

```bash
./scripts/seed.sh
```

> The seed is **not** loaded by default (a normal run only loads `classpath:db/migration`),
> so production databases are never polluted. Remove/comment `APP_SEED_LOCATIONS` when
> not testing.

---

## 5. Start the Spring Boot Backend

In a terminal, from the project root:

```bash
set -a; source .env; set +a   # app config incl. DEEPSEEK_API_KEY for roleplay
source .env.sh                  # JDK 21 + bin/ffprobe on PATH
cd backend-springboot
./mvnw spring-boot:run
```

Or build and run the jar:

```bash
set -a; source .env; set +a
source .env.sh
cd backend-springboot
./mvnw -DskipTests package
java -jar target/speaking-grader-backend-0.0.1-SNAPSHOT.jar
```

The API is available at `http://localhost:8080`.

---

## 5b. Start the Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev        # http://localhost:3000
```

Create `frontend/.env.local`:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-google-oauth-client-id.apps.googleusercontent.com
```

Production build: `npm run build && npm start`.
See `PHASE5_UI_UX_SPEC.md` for routes, components and responsive rules.

---

## 6. End-to-End Smoke Test

1. **Authenticate** — `POST /api/v1/auth/google` with `{ "idToken": "...", "deviceFingerprint": "..." }`.
   Copy `access_token`. The `refresh_token` is set as an `HttpOnly` cookie on `/api/v1/auth`.
   See **[GOOGLE_AUTH_SETUP.md](GOOGLE_AUTH_SETUP.md)** for creating the Google OAuth
   client, setting `GOOGLE_CLIENT_ID`, and obtaining a test ID token.
2. **Create a payment order** — `POST /api/v1/payments/create-order?package_code=CREDIT_10`.
3. **Submit audio** — `POST /api/v1/speaking/submit` (`multipart/form-data`: `audio`, `ielts_part`, `question`) with `Authorization: Bearer <access_token>`.
4. **Poll status** — `GET /api/v1/speaking/status/{jobId}` every 2 seconds until `COMPLETED`.
5. **Verify result** — `GET /api/v1/speaking/history` contains `overall_band` and the persisted grading.

### 6b. Live AI Roleplay smoke test

1. Authenticate as above and copy `access_token`.
2. Send an authenticated request:

```bash
curl -s http://localhost:8080/api/v1/roleplay/reply \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"scenario_id":"hotel_checkin","level":"C1","messages":[
        {"role":"assistant","content":"Good evening! Welcome to the Grand Hotel. How can I help you?"},
        {"role":"user","content":"Hi, I have a reservation for two nights."}
      ]}'
```

Expected: `200` with a JSON body containing an English `reply`, plus `daily_limit` and
`remaining_today` (both `null` for Pro/unlimited). Valid scenario ids come from
`GET /api/v1/roleplay/scenarios` (authenticated); the shipped catalogue has 12 scenarios across
travel, work, food, services, study and social settings. The history must end with a `user`
message. `level` is optional and must be one of that scenario's `levels` (`A2`, `B1`, `B2`, `C1`
or `C2` in the shipped config); if omitted or blank, the scenario's default `level` is used. The
chosen level changes the system-prompt style (vocabulary, sentence complexity, follow-up
questions) and reply length guidance. The endpoint requires a valid JWT and returns `400` for invalid input
(including an unsupported level),
`402` when the user has used today's free roleplay turns, `503` when the provider is unreachable or
not configured, and `502` for other provider failures. Free and trial users get **2 roleplay turns
per Vietnam calendar day**; Pro is unlimited. Roleplay has its own counter and never consumes the
daily 7-turn speaking grading quota. It reads `DEEPSEEK_API_KEY` from the backend environment, so
start the backend after sourcing `.env`.

In the `/roleplay` UI, topic chips filter the cards by their `category`, each card has a CEFR
selector (defaulting to the scenario's `level`), and the selected level is sent with every reply
request. The active and ended screens show the chosen CEFR level, and "Luyện lại tình huống này"
reuses it.

Starting a call enters the focus call room. `Thu nhỏ` returns to the in-page call view without
ending the call; browser Back closes the call and returns to the scenario list. The optional
camera is local-only and off by default, and asks for browser permission when enabled. The voice
button is "Nói" while idle and "Gửi ngay" while listening; live transcript is shown on the main
stage on desktop and in the transcript sheet on mobile. The "Tốc độ" control sets the AI speech
synthesis rate to 0.75×, 1.0×, 1.25× or 1.5× (default 1.0×) for the next utterance. These features
need microphone/camera permissions where applicable (browser secure context), and remain
independent of the backend roleplay API or quota. A camera error is shown inline with a retry
action. The same history behavior is used by Practice results, History results, Mock test setup
and Vocabulary modals: browser Back closes the open layer first.

The composer switch "Tự động gửi khi hết câu" is ON by default. With it ON, the app waits 1.5
seconds after the last recognition fragment ("Đang chờ bạn nói tiếp" plus a countdown) before
sending; speaking again resets the countdown. With it OFF, the same silence moves the sentence
into the input for review and the user presses Send. "Gửi ngay" always sends immediately. Keep
the microphone permission granted; if the browser ends continuous recognition early (common on
Android), the app restarts it while the turn is active, up to four consecutive empty sessions.

### 6c. Edit the roleplay scenarios

The single source of truth is
`backend-springboot/src/main/resources/roleplay/scenarios.json`. To change scenarios without
editing Java or rebuilding the jar, point `ROLEPLAY_SCENARIOS_PATH` at an external file (for
example `file:/opt/englavox/roleplay-scenarios.json`) and restart the backend.

Each array item supports:

| Field | Required | Notes |
| :--- | :--- | :--- |
| `id` | yes | Lowercase letters, digits and underscores; stable API id. |
| `category` | no | Short label shown on the card (defaults to "Khác"). |
| `title`, `subtitle`, `opening`, `placeholder` | yes | Public card and opening content. |
| `level` | yes | Default CEFR level; must be included in `levels`. |
| `levels` | no | Array of selectable CEFR levels for this scenario; defaults to `[level]`. Supported values: `A1`-`C2`. |
| `hints` | no | Array of short suggested phrases for the UI. |
| `role`, `setting` | yes | Internal prompt fields: the AI's character and the learner's situation. |
| `maxWords` | no | 10-120; reply length guidance (defaults to 35). |
| `guidance` | no | Array of extra in-character rules/safety notes for that scenario. |

Internal `role`, `setting`, `maxWords` and `guidance` are never returned by the public scenarios
API. Invalid, empty or duplicate-id configs, an unsupported level, or a default level not present
in `levels` fail backend startup with a clear error. Each level has its own style/sentence
guidance and reply-length factor (`A1` .65, `A2` .8, `B1` 1.0, `B2` 1.2, `C1` 1.4, `C2` 1.6);
the effective cap is `max(12, round(maxWords * factor))`.

### 6d. Learner profile, sync and transcript APIs (H1a)

H1a stores durable learner data under `/api/v1/learner/**` (all endpoints require the bearer
token):

- `GET/PUT /api/v1/learner/profile` — target band, exam date, daily minutes, timezone and
  onboarding status. `PUT` is a full replacement; nullable target/exam clear those values.
- `GET /api/v1/learner/vocabulary` — notebooks, entries and SRS reviews.
  `POST .../notebooks`, `POST .../entries`, `DELETE` those resources, and
  `PUT .../entries/{entryId}/review` with `{ "known": true }`.
- `GET/POST /api/v1/learner/mock-sessions` — metadata, questions and answers. Sending the same
  `client_ref` updates the same session.
- `GET/POST /api/v1/learner/roleplay/sessions` — create with scenario, level and opening message;
  `POST .../{id}/messages` appends a user or assistant turn; `POST .../{id}/end` marks the end.
- `POST /api/v1/learner/import` — idempotent legacy import of vocabulary, reviews and mock sessions.
- `POST /api/v1/learner/events` — versioned event batch (`schema_version: 1`); unknown event names,
  unsupported versions and oversized batches return `400`. Do not send audio, transcripts, email
  addresses or other personal data in event properties.

Open the frontend after signing in: the protected shell performs the first sync using the existing
loading spinner. On the first run for an account, existing vocabulary/SRS/mock `localStorage` data
is imported; on later runs the server state hydrates the local cache. New vocabulary IDs are
client-generated UUIDs. The local owner marker is scoped by the JWT subject, so switching accounts
clears the previous user's local learning cache before loading the new user's data.

H1a deliberately does not add history/privacy screens; those need approved UI mockups before code.

### 6e. H1b history and recording APIs

H1b adds the backend foundation for roleplay history, recording management and resume:

- `POST /api/v1/learner/roleplay/sessions/{sessionId}/reopen` — restores an ended roleplay
  session (clears `ended_at`) and returns its detail/transcript. Returns `409` if another session
  is active; reopening an already-active owned session is idempotent.
- `DELETE /api/v1/learner/roleplay/sessions/{sessionId}` — hard-deletes the owned session;
  messages cascade.
- `DELETE /api/v1/learner/mock-sessions/{sessionId}` — existing H1a endpoint used by H1b history.
- `GET /api/v1/speaking/recordings` — lists the owner's speaking submissions that still have
  audio, with part, question, duration, creation time and S3 object size.
- `DELETE /api/v1/speaking/recordings/{submissionId}/audio` — removes the S3 audio object and
  clears the stored audio reference while keeping the submission, grade and feedback.
- `GET /api/v1/speaking/history` now includes `has_audio`; streaming a deleted recording returns
  `404`. Flyway V6 only makes `speaking_submissions.audio_storage_key` nullable. No
  export-learning-data or delete-learning-data endpoint is part of H1b.

---

H2 frontend entry points: `/mistakes` (Sổ lỗi), `/flashcard` (shared SRS due queue), result
one-fix cards inside `/practice` and `/history?view=<jobId>`, focused retry through
`/practice?part=<n>&q=<question>&retry=<sourceJobId>&fix=<mistakeId>`, and history comparison
through `/history?view=<attemptId>&compare=<otherAttemptId>`.

### 6f. H2 one-fix, Sổ lỗi, SRS and retry event APIs

All routes require the learner access token. H2 responses use snake_case.

- `GET /api/v1/learner/mistakes/one-fix?source_job_id=<jobId>` — one deterministic fix or
  `has_fix:false`. It lazily backfills the requested completed result if needed.
- `GET /api/v1/learner/mistakes?type=all|grammar|vocabulary|pronunciation&status=open|resolved|ignored|all&from=<ISO>&to=<ISO>`
  — Sổ lỗi list (default open, newest first) with whole-account counts. The list lazily backfills up
  to 20 recent completed results for the current user.
- `PATCH /api/v1/learner/mistakes/<mistakeId>` with `{"status":"open|resolved|ignored"}`.
- `GET /api/v1/learner/srs/due?source=all|mistakes|phrases&mode=due|all&limit=50` — shared
  FSRS-5 queue, source context and next-interval previews for ratings 1–4.
- `POST /api/v1/learner/srs/reviews` with `{"card_type":"mistake|phrase","card_id":"...","rating":1..4}`
  — rating 1 Again, 2 Hard, 3 Good, 4 Easy.
- `GET /api/v1/learner/practice-drills/<mistakeId>?set=A|B` — owner-scoped type-specific drill
  definition (pronunciation word/chunk/long-shadowing passage, grammar or vocabulary questions, and
  `next_set`). Vocabulary fallback returns `kind:"free_recall"` with `answer` and `placeholder`
  plus the blanked context. Empty/unsupported mistakes return `available:false` with a reason; the
  endpoint is read-only and does not consume quota.
- `POST /api/v1/speaking/pronunciation-check/phrase` with multipart `text` and `audio` — queues a
  transient short/long chunk phoneme check. The worker queue `phrase_check_queue` returns per-word
  transcript, IPA, phoneme segments and word-match score through the existing
  `GET /api/v1/speaking/pronunciation-check/<checkId>` poll. It is additive to the single-word
  check, does not store audio in S3, and does not change DeepSeek grading, quota or SRS.
- The drill UI is `/practice?drill=<mistakeId>&set=A|B`. Pronunciation has three steps: word
  (with Nghe mẫu and manual stop/replay/send; the result stays visible before an explicit
  continue), short shadowing (transcript + IPA red mismatch + word-match), and long shadowing
  (10–15s sample answer + transcript/score, no IPA). 80% word match is the target; below that
  learners can retry or explicitly continue to the next step. The self-rating box is at the bottom
  of the main card at every step. Flashcard mistake cards render the same practice inline; the old
  “Luyện lỗi này” CTA is removed there. Sổ lỗi/one-fix still use the drill; the full-answer retry
  below is the secondary option.
- Focused retry reuses `POST /api/v1/speaking/submit`; add optional form fields
  `retry_source_job_id` and `retry_fix_id` (the fix must be linked to that source). This emits
  `retry_started`, and the completed callback emits `retry_completed`; quota, grading and the worker
  contract are unchanged.

---

## 7. Run the Unit Tests

```bash
source .env.sh
cd backend-springboot
./mvnw test
```

Expected: 160 tests, 0 failures (JWT, PayOS signature, payment fulfillment, callback refunds,
roleplay scenario config loading, level-specific prompting, validation/quota, account roleplay
quota fields, the DeepSeek roleplay client, plus H1a learner profile, vocabulary/SRS, mock/roleplay
session, event ingestion and legacy-import service tests).

---

## 8. Explore the API with OpenAPI / Swagger UI

The backend serves an OpenAPI 3 document automatically:

- **Swagger UI:** `http://localhost:8080/swagger-ui/index.html`
- **Raw spec:** `http://localhost:8080/v3/api-docs`

Use the **Authorize** button in Swagger UI to paste your access token (from
`POST /api/v1/auth/google`); it is sent as `Authorization: Bearer <token>`.
Webhook and internal-callback endpoints are shown without bearer auth because they
use their own header/signature checks.

---

## 9. Exercise the API with Postman

Import `postman/IELTS_Speaking_API.postman_collection.json` into Postman.

1. Create an environment with variables:
   - `base_url` = `http://localhost:8080`
   - `access_token` = your bearer token (from step 6.1)
   - `internal_api_key` = same as `INTERNAL_API_KEY`
   - `sepay_api_key` = same as `SEPAY_API_KEY`
2. Run the requests in the "Auth", "Payments", "Webhooks", "Speaking", "Admin" folders.
3. The "Webhooks" -> "SePay (fulfill order)" request uses the order code returned by
   "Create payment order" (`{{order_code}}` variable is set automatically by a test script).

---

## 10. Troubleshooting

| Symptom | Cause / fix |
| :--- | :--- |
| `zsh: command not found: mvn` | Use the bundled wrapper: `cd backend-springboot && ./mvnw ...` (no Maven install needed). |
| `zsh: command not found: ffprobe` | Run `source .env.sh` (puts the bundled `bin/ffprobe` on PATH). |
| `cannot find symbol` for Lombok getters | You are on JDK 27. Run `source .env.sh` to switch to JDK 21, or `export JAVA_HOME=$(/usr/libexec/java_home -v 21)`. |
| `mvnw` fails with "Could not find or load main class ... MavenWrapperMain" | Make sure `backend-springboot/.mvn/wrapper/maven-wrapper.properties` exists (it ships with the repo). |
| 401 on every protected endpoint | Missing/expired token, or `JWT_SECRET` mismatch. Check Redis is reachable (`spring.data.redis.host` / `REDIS_HOST`). |
| `RedisConnectionFailure` | Redis not running or wrong `REDIS_HOST`/`REDIS_PORT`. |
| 403 on `/api/v1/admin/**` | Logged-in user is not `ADMIN`. Seed `role = 'ADMIN'` or promote the user. |
| Webhook returns `ignored` | Order code already fulfilled (idempotent) or transfer note does not match `IELTS<orderCode>`. |
| Audio rejected with duration error | File exceeds 65s (Free) / 185s (Pro); check `ffprobe` is installed. |
| Worker never calls back | `INTERNAL_API_KEY` / `BACKEND_CALLBACK_BASE_URL` not set or backend not reachable from the container. |
