# EnglaVox — IELTS Speaking AI

> **EnglaVox** — thương hiệu mới của nền tảng luyện nói tiếng Anh & IELTS Speaking với AI.
>
> Nền tảng luyện và chấm IELTS Speaking tự động: ghi âm trực tiếp trên trình duyệt, phân tích âm thanh self-hosted (WhisperX + ONNX phoneme) và chấm điểm 4 tiêu chí IELTS bằng DeepSeek LLM — kèm sửa lỗi chi tiết, câu mẫu, luyện phát âm, mock test và thanh toán VietQR.

Monorepo gồm **3 service** + hạ tầng local qua Docker Compose:

| Thành phần | Công nghệ | Thư mục |
| :--- | :--- | :--- |
| Frontend Web App | Next.js 14 (App Router) + TypeScript + Tailwind CSS | [`frontend/`](frontend) |
| Core Backend API | Java 21 + Spring Boot 3.3.x + Spring Security + JPA + Flyway | [`backend-springboot/`](backend-springboot) |
| AI Worker | Python + WhisperX + ONNX Runtime (INT8 phoneme GOP) + DeepSeek API | [`ai-worker/`](ai-worker) |
| Infrastructure | PostgreSQL 16, Redis 7, MinIO (S3) | [`docker-compose.yml`](docker-compose.yml) |

---

## 1. Feature Introduction

### 1.1. Luyện nói & chấm bài (Practice)
- **Ghi âm ngay trên trình duyệt** (MediaRecorder + sóng âm Web Audio), đếm ngược theo gói: tối đa **65s (Free) / 185s (Pro)**, tối thiểu 3s.
- **Câu hỏi theo Part 1 / 2 / 3** kèm ngân hàng 64 câu Forecast (16 chủ đề), trạng thái từng chủ đề (đã làm / đang làm / chưa làm), ghim chủ đề yêu thích.
- **Nghe câu hỏi** bằng TTS (giọng Anh/US) trước khi nói.
- **Xử lý bất đồng bộ**: sau khi nộp → thanh tiến trình realtime (`PENDING → PROCESSING_AUDIO → GRADING_LLM → COMPLETED`) nhờ polling mỗi 2 giây.

### 1.2. Kết quả chấm chi tiết (Result Panel)
- **Overall band** làm tròn chuẩn IELTS + 4 tiêu chí: *Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation*.
- **Transcript tương tác**:
  - Từ phát âm lỗi được gạch vàng kèm IPA, màu theo mức (đỏ <65 / vàng 65–84 / xanh ≥85).
  - **Ngữ pháp**: box tím bao trọn câu sai, bấm vào xem câu sửa + giải thích.
  - **Từ vựng**: box xanh cho cụm cần nâng cấp (`original → suggested`) — kể cả cụm chồng lấn một phần với box ngữ pháp vẫn được tô đầy đủ.
  - **Chế độ chọn lỗi thống nhất**: chọn 1 lỗi (từ transcript hoặc từ tab *Sửa*) → lỗi đó giữ nguyên màu, các lỗi khác và text thường mờ đi 0.45; bấm lần nữa để bỏ chọn.
- **Tab Nhận xét**: điểm mạnh, điểm cần cải thiện, gợi ý hành động; phần Ngữ pháp có thêm khối **"Gợi ý phát triển câu (Speaking)"**.
- **Tab Sửa (N)**: danh sách lỗi theo tiêu chí đang chọn (ngữ pháp / từ vựng / phát âm), bấm card để spotlight lỗi tương ứng trong transcript. Mọi từ gạch vàng đều có card (từ bị flag acoustic nhưng thiếu trong priority list được tự bổ sung).
- **Phát âm từng từ**: bấm từ → modal luyện phát âm (IPA, điểm, âm vị sai, nghe mẫu); ghi âm check lại từng từ qua endpoint `pronunciation-check`.
- **Câu mẫu**: tab *Câu mẫu đã sửa lỗi* / *Câu mẫu nâng band*, TTS phát lại, chip **"Cụm hay để lưu"** để lưu vào sổ từ vựng.
- **Nghe lại bản ghi gốc** với waveform kéo chọn thời điểm.

### 1.3. Luyện phát âm & Sổ từ vựng
- **Sổ từ vựng** (notebooks): lưu cụm hay từ câu mẫu, xem IPA tự động (g2p), nghe TTS, play/pause.
- **Lộ trình luyện phát âm** ưu tiên các từ điểm thấp trong bài vừa làm.

### 1.4. Mock Test
- Cấu hình Full test / Part 1 / Part 2 / Part 2+3, số câu, giọng đọc, timer.
- Runner có đếm ngược từng câu, timer chuẩn bị + nói cho Part 2; kết thúc có **báo cáo tổng hợp điểm**.

### 1.5. Lịch sử & Thống kê
- **History** nhóm theo câu hỏi, lọc Part, mở rộng xem từng lần làm; xem lại kết quả bằng đúng Result Panel.
- **Heatmap luyện tập + streak** tính từ ngày làm bài.
- Dashboard tổng quan: quota còn lại, kế hoạch/credits, thông tin tài khoản.

### 1.6. Tài khoản, Freemium & Thanh toán
- **Đăng nhập Google** (Google Identity Services → ID token → verify ở backend), access token JWT 15m + refresh token 14d trong cookie `HttpOnly` xoay vòng đơn lần (lưu JTI trong Redis).
- **Freemium**: quota ngày theo múi giờ `Asia/Ho_Chi_Minh`, trial 3 ngày giới hạn 2 tài khoản / thiết bị–IP (chống lạm dụng bằng `device_fingerprint` + `signup_ip`).
- **Bảng giá**: gói `CREDIT_10`, `CREDIT_30`, `PRO_MONTHLY`.
- **Thanh toán VietQR**: tạo order → trang `/checkout/:orderCode` với QR, thông tin chuyển khoản, nội dung `IELTS<orderCode>`; webhook SePay (`Authorization: Apikey`) & PayOS (HMAC-SHA256) → cộng credits/gia hạn Pro **idempotent** (chỉ thanh toán và fulfill 1 lần).
- **Admin**: ban/unban user, role-based access (`ROLE_ADMIN`).
- **Dark mode**, responsive web-first (sidebar → icon rail dưới 1024px), giao diện tiếng Việt.

---

## 2. System Architecture

### 2.1. Sơ đồ tổng thể
```text
┌───────────────┐     HTTPS / JSON      ┌──────────────────────────┐
│   Browser     │ ────────────────────▶ │  Spring Boot API :8080   │ ─── Google ID token verify
│  Next.js 14   │ ◀──────────────────── │  (Auth, Quota, Payments) │ ─── SePay / PayOS webhooks
│  :3000        │   polling 2s status   └──────┬─────────────┬─────┘
└───────────────┘                                │             │
                                                 │ LPUSH       │ upload audio
                                                 ▼             ▼
                                        ┌────────────┐  ┌──────────────┐
                                        │ Redis :6379│  │ MinIO / R2   │
                                        │ job queue  │  │ S3 audio     │
                                        └─────┬──────┘  └──────┬───────┘
                                              │ BRPOP          │ download
                                              ▼                ▼
                                        ┌────────────────────────────┐        HTTPS (JSON mode)
                                        │        AI Worker           │ ─────────────────────────▶ DeepSeek API
                                        │ WhisperX + ONNX phoneme    │
                                        │ + DeepSeek grading         │
                                        └─────────────┬──────────────┘
                                                      │ POST /api/v1/internal/submissions/{jobId}/callback
                                                      │ header X-Internal-Api-Key
                                                      ▼
                                        ┌──────────────────────────┐
                                        │ Spring Boot Internal     │ → PostgreSQL :5432
                                        │ (persist result / refund)│
                                        └──────────────────────────┘
```

### 2.2. Luồng chấm bài (async end-to-end)
1. `POST /api/v1/speaking/submit` (multipart audio) → Spring Boot kiểm tra backpressure (`LLEN speaking_jobs_queue < 30`), **ffprobe** xác thực thời lượng thật, trừ quota/credits **atomic**, upload audio lên S3, lưu submission `PENDING`, `LPUSH` job vào Redis, trả `202 Accepted { job_id }`.
2. Worker `BRPOP` job → tải audio → **WhisperX** (ASR + word alignment, VAD) → **ONNX int8 phoneme GOP** (`pronunciation-en`) → tính WPM, pause, từ phát âm lỗi (tối đa 15 từ `score < 65`) → gọi **DeepSeek** (JSON mode + Context Caching) chấm 4 tiêu chí & feedback tiếng Việt → ghi `job_status:{jobId}` vào Redis (TTL 24h).
3. Worker gọi callback nội bộ → nếu `COMPLETED`: lưu `overall_band` + `result_json` (JSONB) vào PostgreSQL; nếu `FAILED`: **hoàn quota/credits idempotent** (`is_refunded = TRUE` với guard).
4. Frontend poll `GET /api/v1/speaking/status/{jobId}` mỗi 2s và hiển thị kết quả.

### 2.3. Kiến trúc AI 2 tầng (chi phí thấp)
- **Tầng âm thanh (self-hosted, miễn phí/license mở)**: WhisperX (BSD/MIT) + alignment + ONNX INT8 phoneme (Apache-2.0). Đo: word timestamps, WPM, hesitation pauses, GOP score từng phoneme.
- **Tầng ngữ nghĩa (DeepSeek API)**: chấm rubric IELTS, đề xuất sửa ngữ pháp/từ vựng, câu mẫu, phát âm ưu tiên. `SYSTEM_PROMPT` **hoàn toàn tĩnh** để tận dụng **Context Caching** (giảm tới ~90% chi phí input token). Kết quả trả JSON schema cố định; band tổng hợp được làm tròn bằng `round_ielts_overall()`.
- Khác biệt chính: model local xử lý âm thanh nhẹ, LLM chỉ nhận metrics JSON gọn (không gửi audio / timestamp thô).

### 2.4. Data model (PostgreSQL)
| Bảng | Vai trò |
| :--- | :--- |
| `users` | Danh tính, plan (`FREE`/`PRO_MONTHLY`), credits, trial, cờ ban, `device_fingerprint`, `signup_ip` |
| `daily_usage_quotas` | Đếm quota ngày theo `usage_date` (reset theo `Asia/Ho_Chi_Minh`), `UNIQUE(user_id, usage_date)` |
| `speaking_submissions` | Bài nộp: audio key, duration, `quota_source`, `is_refunded`, `status`, `overall_band`, `result_json` (JSONB) |
| `payment_orders` | Order code 8 chữ số, package, amount, `status` (PENDING/PAID/EXPIRED), gateway tx id |

Schema quản lý bởi **Flyway** (`backend-springboot/src/main/resources/db/migration/`), chạy tự động khi backend khởi động.

### 2.5. Bảo mật
- Access token HS256 15m (header `Authorization: Bearer`), refresh token 14d trong cookie `HttpOnly` scope `/api/v1/auth`, **xoay vòng đơn lần** (Xóa JTI cũ trong Redis trước khi cấp mới).
- Internal callback bảo vệ bằng `X-Internal-Api-Key`.
- Webhook: SePay kiểm tra header `Apikey`; PayOS verify HMAC-SHA256 (sort key alphabet, so sánh constant-time).
- Không hardcode secret: mọi thứ qua biến môi trường.

---

## 3. Getting Started (Local)

### 3.1. Yêu cầu
- Docker Desktop (PostgreSQL 16, Redis 7, MinIO, AI worker)
- JDK 17–24 (khuyên 21) — *Lombok không chạy trên JDK 27*
- Maven wrapper `./mvnw` (không cần cài Maven), `ffprobe`
- Node.js 18+ và `npm` cho frontend

### 3.2. Cấu hình môi trường
```bash
cp .env.example .env        # điền DEEPSEEK_API_KEY, GOOGLE_CLIENT_ID, JWT_SECRET, INTERNAL_API_KEY...
```
`frontend/.env.local`:
```dotenv
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_GOOGLE_CLIENT_ID=<google-oauth-client-id>
```
> `.env` và `.env.local` đã được `.gitignore` — **không bao giờ commit**. `.env.example` chỉ chứa placeholder.

### 3.3. Chạy từng service
```bash
# 1) Hạ tầng + AI worker
docker compose up -d --build
docker compose logs -f ai-worker     # chờ "[Worker] Listening on queue 'speaking_jobs_queue'"

# 2) Backend (JDK 21; Flyway tự tạo bảng)
source .env.sh && cd backend-springboot && ./mvnw spring-boot:run

# 3) Frontend
cd frontend && npm install && npm run dev    # http://localhost:3000
```

Cổng: backend `http://localhost:8080` (Swagger UI `/swagger-ui/index.html`), frontend `http://localhost:3000`, PostgreSQL `5432`, Redis `6379`, MinIO API `9000` / console `9001`.

### 3.4. Seed dữ liệu test (chỉ local)
Đặt `APP_SEED_LOCATIONS=classpath:db/migration,classpath:db/seed` trong `.env` rồi khởi động backend (hoặc `./scripts/seed.sh`). Tài khoản mẫu: `admin@test.ielts`, `pro@test.ielts`, `free@test.ielts`, `banned@test.ielts`.

Hướng dẫn chi tiết hơn: [`RUN_GUIDE.md`](RUN_GUIDE.md), cấu hình Google OAuth: [`GOOGLE_AUTH_SETUP.md`](GOOGLE_AUTH_SETUP.md).

### 3.5. Kiểm thử
```bash
source .env.sh && cd backend-springboot && ./mvnw test
```

---

## 4. Guidelines (Quy ước phát triển)

### 4.1. Quy tắc bất biến (xem thêm [`AGENTS.md`](AGENTS.md))
1. **`SYSTEM_PROMPT` tĩnh 100%** trong `ai-worker/deepseek_grader.py` — không chèn dữ liệu động (timestamp, userId, question); dữ liệu động chỉ nằm trong message `user`.
2. **Atomic SQL** cho quota/credits/payment transitions (native `UPDATE ... WHERE ...`), không dùng read-modify-write ORM.
3. **Timezone** `Asia/Ho_Chi_Minh` cho reset quota ngày; thời lượng audio **luôn** kiểm bằng `ffprobe` server-side.
4. **JWT refresh cookie** scope `/api/v1/auth`, JTI lưu Redis cho rotation đơn lần.
5. **Ngôn ngữ**: source code, comment, log, tài liệu bằng **tiếng Anh**; ngoại lệ duy nhất là giá trị/tiếng Việt cho feedback IELTS trong `SYSTEM_PROMPT`.

### 4.2. Quy ước code
- **Java/Spring**: Java 17+; `@Transactional` cho mọi luồng ghi nhiều bước; `@AuthenticationPrincipal UUID userId` cho endpoint cần auth; DTO record; lỗi qua exception rõ ràng.
- **Python**: khởi tạo model nặng 1 lần ở `IELTSAudioAnalyzer.__init__`; `try/finally` xóa file tạm; gửi tối đa 15 từ sai tới DeepSeek (đã lọc timestamp).
- **TS/React**: components functional + hooks; giữ giao diện tiếng Việt; icon SVG stroke; responsive web-first.
- **Commit message**: Conventional style (`feat:`, `fix:`, `docs:`, `chore:`), ngắn gọn, tiếng Anh.

### 4.3. Quy trình Git (bắt buộc)
1. **Không commit trực tiếp lên `main`.**
2. Mỗi thay đổi tạo feature branch: `git checkout -b fix/<mô-tả>` hoặc `feat/...`, `docs/...`.
3. Đẩy branch và **mở Pull Request** vào `main`; cần được **chủ repo cho phép** mới được push/merge.
4. Cập nhật tài liệu đi kèm (`WORK_LOG.md`, `README.md`, `ARCHITECTURE.md`, `GUIDELINE.md`, `AGENTS.md`) khi thay đổi endpoint / env / contract.

### 4.4. Contracts & thay đổi schema
- Redis job payload hoặc callback JSON đổi ⇒ sửa **cả** `backend-springboot` và `ai-worker` trong cùng thay đổi.
- Schema: tạo migration Flyway mới (ví dụ `V2__add_column.sql`), **không sửa** migration đã áp dụng.
- Endpoint/env mới ⇒ cập nhật `README`/`RUN_GUIDE`/`AGENTS.md`.

### 4.5. Nguyên tắc xử lý lỗi & logging
- Worker cập nhật trạng thái job có ngữ cảnh; lỗi `FAILED` kèm `error` message và kích hoạt hoàn quota.
- Không log secrets. CORS giới hạn origin ở production (mặc định dev `http://localhost:3000`).

---

## 5. Cấu trúc thư mục
```text
ielts-speaking-ai-project/
├── frontend/                 # Next.js 14 App Router (src/app, src/components, src/lib)
├── backend-springboot/       # Spring Boot 3: controllers, services, repositories, Flyway migrations
├── ai-worker/                # worker.py, audio_pipeline.py, deepseek_grader.py, Dockerfile
├── bin/ffprobe               # binary macOS arm64 cho local dev (không commit)
├── mockups/                  # HTML/PNG mockup của quá trình thiết kế UI
├── postman/                  # Postman collection cho API
├── scripts/seed.sh           # nạp dữ liệu mẫu
├── docker-compose.yml        # PostgreSQL, Redis, MinIO, ai-worker
├── .env.example              # mẫu biến môi trường (chỉ placeholder, GOOGLE_CLIENT_ID công khai)
├── ARCHITECTURE.md           # thiết kế hệ thống & luồng dữ liệu chi tiết
├── GUIDELINE.md              # quy chuẩn kỹ thuật & security checklist
├── RUN_GUIDE.md              # hướng dẫn chạy & test chi tiết
├── AGENTS.md                 # invariants cho AI coding agent
└── WORK_LOG.md               # nhật ký theo từng thay đổi
```

## 6. Tài liệu liên quan
- [ARCHITECTURE.md](ARCHITECTURE.md) — thiết kế, luồng, schema DB, ghi chú scale GPU & R2.
- [GUIDELINE.md](GUIDELINE.md) — coding standard, security checklist, quy trình test.
- [RUN_GUIDE.md](RUN_GUIDE.md) — chạy full stack, smoke test, Swagger, Postman, troubleshooting.
- [PROJECT_REQUIREMENTS_ROADMAP.md](PROJECT_REQUIREMENTS_ROADMAP.md) — roadmap theo phase.
- [AGENTS.md](AGENTS.md) — ràng buộc kiến trúc & hệ thống cho AI agent.
- [PHASE5_UI_UX_SPEC.md](PHASE5_UI_UX_SPEC.md) — spec UI/UX chi tiết.

## 7. License
Dự án đồ án cá nhân — tham khảo trước khi sử dụng thương mại. Dependencies phải tương thích (WhisperX BSD-4, faster-whisper MIT, pronunciation-en Apache-2.0); tránh đưa model AGPL vào bản thương mại.
