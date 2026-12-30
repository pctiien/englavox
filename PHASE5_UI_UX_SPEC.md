# PHASE5_UI_UX_SPEC.md — Phase 5 Frontend UI/UX Specification

Status: **Draft for approval** (do not build yet).
Inputs: `UI_UX_RESEARCH.md`, existing backend API (`/api/v1/**`), screenshots from
Luyennoi.com and Eliospeak.com.

---

## 1. Scope & Stack

- **App type:** responsive web app (desktop-first, mobile-friendly).
- **Frontend stack:** Next.js 14 (App Router) + TypeScript + Tailwind CSS.
  Chosen because: SSR landing/marketing pages, client components for recorder,
  file-based routing, good DX.
- **Auth:** Google Identity Services (GSI) → `POST /api/v1/auth/google`,
  access token in memory + refresh via HttpOnly cookie (`credentials: 'include'`),
  auto refresh on 401.
- **State:** React Query for server state (polling status), Zustand or context for
  auth/session.
- **API base:** `NEXT_PUBLIC_API_URL` (default `http://localhost:8080`).

Out of scope for Phase 5 v1: multi-level sample answers, TTS examiner voices,
topic-library backend (see Gap list §9), teacher/center features.

---

## 2. Information architecture (screens)

| # | Route | Screen | Auth | Purpose |
| :-: | :--- | :--- | :-: | :--- |
| S1 | `/` | Landing | public | Marketing: hero, stats, how it works, pricing, FAQ |
| S2 | `/login` | Login | public | Google sign-in |
| S3 | `/dashboard` | Home / Dashboard | 🔒 | Quota today, streak, heatmap, quick practice, recent history |
| S4 | `/practice` | Practice (single question) | 🔒 | Record one answer → grading → result |
| S5 | `/mock` | Mock test config | 🔒 | Choose mode (Full / Part 1 / Part 2 / Part 2+3), questions, voice, timer |
| S6 | `/mock/run` | Mock test runner | 🔒 | Guided multi-question exam flow |
| S7 | `/mock/result/:id` | Mock score report | 🔒 | Overall + 4 criteria + per-part breakdown |
| S8 | `/history` | History | 🔒 | All submissions, expandable detail |
| S9 | `/pricing` | Pricing | 🔒 | Packages → VietQR checkout |
| S10 | `/account` | Account | 🔒 | Profile, plan, credits, trial, logout |

Web-first: there is **no bottom navigation**. Below 1024px the sidebar collapses into a
narrow **icon rail (84px)** — same icons, active green pill, labels as tooltips. Below
760px the content becomes single-column.

---

## 3. Global layout

```
Desktop (≥1024px)                          Compact (<1024px, web)
┌──────────┬──────────────────────────┐    ┌────┬──────────────────┐
│ Sidebar  │ Top bar: breadcrumb +    │    │    │ Top bar          │
│  logo    │   quota chip + account   │    ├────┼──────────────────┤
│  Home    ├──────────────────────────┤    │    │ Page content     │
│  Practice│                          │    │    │ (single column)  │
│  Mock    │      Page content        │    │    │                  │
│  History │                          │    │    │                  │
│  Pricing │                          │    │    │                  │
│  Account │                          │    │    │                  │
│  quota   │                          │    │    └──────────────────┘
│  streak  │                          │    └────┘ sidebar = 84px icon rail
└──────────┴──────────────────────────┘
```

- Sidebar bottom: **quota card** (`X / 3 lượt miễn phí hôm nay` with a thin green
  progress bar + streak `N ngày`, or `Pro — không giới hạn`) and an **account row**
  (initials avatar + name + plan label).
- Top bar: breadcrumb, `Báo lỗi` link, account chip (avatar/initials, plan badge).

**Design tokens (green · white · amber)**
- Brand palette: **green primary** `#16A34A` (deep `#128A3E`, soft `#E9F7EE`),
  **white surfaces** `#FFFFFF`, **amber accent** `#EAB308` (deep `#B58105`,
  soft `#FEF7DD`).
- Text: ink `#14231A`; muted `#66776D`; page bg `#F5FAF6`; border `#E3EEE6`.
- Band colors: `≥7` green `#16A34A`, `5–6.5` amber `#D97706`, `<5` red `#DC2626`.
- Pron word colors (match backend threshold): green ≥85, amber 65–84, red <65.
- Radius 16px cards, soft shadow; sans-serif (Inter/system).
- Type: 12/14/16/18/24/32; band number display 40–56.

**Left navigation (Luyennoi-inspired, modern & refined)**
- Width 248px, white, right hairline border, generous padding.
- **Brand block** top: 34px rounded-square green gradient mark with monogram +
  wordmark (semibold, tight tracking).
- Nav grouped with uppercase micro-labels (`LUYỆN TẬP`, `TÀI KHOẢN`),
  10.5px, letter-spaced, muted — creates hierarchy without clutter.
- **Nav items**: 44px rows, 12px radius, 18px stroke-style SVG icons (not emoji),
  14px/500 text `#56665D`; hover → very light green `#F3F8F4`.
- **Active item**: soft green pill `#E9F7EE`, green bold text, icon at full
  opacity, plus a 4px green bar on the far-left edge (same cue as Luyennoi).
- Bottom: **quota card** (used/total + thin progress bar + streak) and an
  **account row** (avatar initials + name + plan label) in a bordered rounded box.
- Compact: sidebar collapses into an 84px icon rail (same icons/active pill, labels hidden).

### Responsive behavior (mandatory — every screen)

Breakpoints: **≥1280** desktop (full layout), **1024–1279** compact desktop,
**640–1023** tablet, **<640** mobile.

| Region | ≥1024 | 640–1023 | <640 |
| :--- | :--- | :--- | :--- |
| Sidebar (248px) | visible | icon rail 84px | icon rail 84px (labels as tooltips) |
| Practice split (≈1.15/0.85) | 2 columns | 1 column | 1 column |
| Landing hero | 2 columns | 1 column | 1 column |
| Stat/quick-practice grids | 4 cols / 3 cols | 2 cols | 1 col |
| Criterion chips | 4 across | 2 across | 2 across |
| Tables (history) | full | `table-layout:fixed` + wrap | wrap, horizontal scroll if needed |
| Band ring / bubbles | 96px / 90px | 80px | 64–72px |
| Recorder | row (mic + wave + timer) | row | row but mic 52px, smaller timer |
| Modals (mock config, VietQR) | centered card | centered | bottom-sheet style |
| Decorative floaters | shown | reduced (≤4) | hidden or fewer |

Rules:
- `html, body { overflow-x: hidden }`, all grids get `min-width: 0`, tables
  `table-layout: fixed` + `overflow-wrap: anywhere` to avoid horizontal scroll.
- Touch targets ≥44px; verify the icon rail at 768–1023px and the single-column layout at 360–430px.
- Recorder, grading stepper and result panel must remain single-column and
  fully usable on 360–430px wide screens.
- `prefers-reduced-motion` disables all animations.
- Verify each screen at 360px, 768px and 1280px before sign-off.

---

## 4. Screen specs

### S1 Landing (`/`)
- Sticky top bar: logo | Cách luyện · Thi thử · Bảng giá · Đăng nhập (or "Mở app" if logged in).
- **Hero**: headline "Luyện nói IELTS. Sửa từng âm sai." + sub + CTA
  `Thử ngay, không cần đăng nhập` (→ `/practice` as guest? see Auth §5; default
  route to login) + link "Đăng nhập nhận 3 lượt chấm miễn phí mỗi ngày".
  Right: score bubble illustration (4 criteria + overall).
- **Stats bar**: 4 cells (e.g. "3 lượt miễn phí/ngày", "4 tiêu chí IELTS",
  "2 mức giới hạn 65s/185s", "Chấm bằng AI").
- **How it works**: 3 steps (Ghi âm → AI chấm → Xem chi tiết & câu mẫu).
- **Sample result preview**: static screenshot-like card of result panel.
- **Pricing preview** → link `/pricing`.
- **FAQ** + footer (links: Bảng giá, Chính sách, Điều khoản, Liên hệ).

### S2 Login (`/login`)
- Card center: Google sign-in button (GSI) + note "Bằng cách tiếp tục bạn đồng ý
  với Điều khoản". On success → `/dashboard`.
- On 401/invalid token → inline error.
- Google `client_id` from `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

### S3 Dashboard (`/dashboard`)
- **Quota card**: today's used/remaining (from account or a lightweight
  `GET /api/v1/me` — see Gap; fallback: derive from history count for today).
- **Streak** + **heatmap** (last ~20 weeks) computed client-side from
  `GET /api/v1/speaking/history` `created_at` dates.
- **Quick practice** tiles: `Part 1`, `Part 2`, `Part 3`, `Thi thử` (→ `/mock`).
- **Recent history** (last 5): band, part, question, date, status; click → detail.
- Empty state: illustration + "Hãy nói câu đầu tiên" CTA.

### S4 Practice (`/practice`) — the core screen
Layout: two columns (left attempt/grading, right helper).

**Query params:** `?part=1&question=...&qid=...` (question bank comes later).

Left column:
1. **Question header**: part badge, question text, `▶ Nghe câu hỏi` (Web Speech
   API TTS), bookmark.
2. **Recorder** (`Recorder` component):
   - big mic button, live waveform (Web Audio analyser), elapsed timer
     `mm:ss`, max-duration hint from plan (Free 65s / Pro 185s), min `≥3s`.
   - states: idle → recording → uploading (`Đang tải lên`) → grading.
   - `Dừng` → `Gửi bài` (or auto-submit if "hands-free").
3. **Grading stepper**: `PENDING` → `PROCESSING_AUDIO` → `GRADING_LLM` → `COMPLETED`
   (poll `GET /api/v1/speaking/status/{jobId}` every 2s, then fetch result).
   On `FAILED`: error card + "Thử lại" (quota refunded server-side).
4. **Result panel** (shown when COMPLETED):
   - **Band ring** overall + `Mạnh nhất: <criterion>` + 2 bullet highlights
     (from `detailed_feedback` strengths/weaknesses).
   - **4 criterion chips** (Trôi chảy / Từ vựng / Ngữ pháp / Phát âm) — click to
     switch the right detail.
   - **Tabs**: `Tiêu chí` | `Bài nói` | `AI sửa`.
     - `Tiêu chí` → per-criterion strengths / weaknesses / tip; for PR show
       `average_pronunciation_score` + priority words with IPA.
     - `Bài nói` → transcript with **word highlighting** (red/amber from
       `mispronounced_words` scores) + IPA inline for flagged words + audio replay.
     - `AI sửa` → grammar corrections (original → corrected + explanation),
       upgraded vocabulary (original → suggested + explanation).
   - **Sample answer** card: target band + content + `Nghe mẫu` / `Nghe chậm`
     (TTS).
   - Actions: `Nói lại` (reset recorder), `Xong` (→ history).

Right column (helper):
- Tabs `Gợi ý` | `Câu mẫu` — initially empty until result; after result show
  `sample_answer`.
- `Từ vựng chủ đề` button (static list placeholder v1).
- `Ghi chú` textarea (localStorage per question).

Error states: network, 401 (redirect login), 402 (quota exhausted → pricing modal),
413 (file too big), 400 (too short/long).

### S5 Mock test config (`/mock`)
- Cards: `Full test` (Part 1+2+3), `Part 1` (6 câu, 4–5 phút), `Part 2`
  (1 cue card), `Part 2 + 3` (cue card + 4 câu).
- Config modal: number of questions (for Part 1), hands-free toggle, time limit
  per question (default 40s), "examiner voice" — v1: browser TTS voice selector
  (no backend TTS yet).
- `Bắt đầu` → `/mock/run`.

### S6 Mock test runner (`/mock/run`)
- Top: `✕ Part 1`, `Câu k/N`, progress bar.
- States per question: `listening` (TTS reads question, optional hide text
  toggle `Hiện chữ`) → `recording` (countdown, waveform) → `uploading` →
  `grading` (stepper) → `result summary` (band chip, 4 criteria) → `Tiếp`.
- Part 2: show cue card + 1-minute prep countdown + 2-minute talk timer.
- At the end: aggregate weighted overall (compute from parts) → `/mock/result/:id`.
  v1 persistence: store session in localStorage + each submit creates a
  submission record in backend; mock result page aggregates by session's job IDs.

### S7 Mock score report (`/mock/result/:id`)
- Big overall band ring, 4 criteria chips, per-part breakdown list, weakest
  criterion highlight, "Luyện lại câu yếu nhất" CTA → `/practice`.
- (Reuses `BandRing`, `CriterionChip`, `ResultPanel` components.)

### S8 History (`/history`)
- List of `GET /api/v1/speaking/history` items: part, question, duration,
  status, overall band, created_at. Expand item → loads full result (from
  `GET /status/{jobId}`) and shows the same `ResultPanel`.
- Filters: Part, status, date range (client-side).
- Pagination or "load more" (backend returns full list for now → client slice).

### S9 Pricing (`/pricing`)
- Current plan card: plan type/trial/credits/expiry (from account endpoint, Gap).
- 3 package cards: `CREDIT_10` 49.000đ, `CREDIT_30` 129.000đ, `PRO_MONTHLY`
  199.000đ → button `Thanh toán`.
- Click → `POST /api/v1/payments/create-order?package_code=...` → navigate to
  **S9b Checkout** (`/checkout/:orderCode`) or open it as a full page (works better
  for QR scanning + back button).
- Failure/expired state.

### S9b Payment QR checkout (`/checkout/:orderCode`) — **required screen**
Based on Luyennoi's payment page + SePay/VietQR payment-page best practices.

**Layout (desktop 2-column, mobile single-column):**
- Top bar: `← Quay lại` (back to `/pricing`).
- **Left card — order + QR:**
  - Package summary row: thumbnail/icon, `Gói <name>`, `+<credits> lượt` or
    `+30 ngày`, and the date effect (e.g. `Còn 29 ngày → 59 ngày, dùng đến 25-02-2027`,
    from current plan expiry + package duration).
  - **QR image** (`vietqr_url`) — large, tappable to zoom/open, inside a framed card.
  - **Status strip** under the QR (grey placeholder area that animates):
    - `Đang chờ tiền về... thường dưới 1 phút` with spinner/animated dots
    - on paid → green check + `Đã thanh toán!` + auto-redirect/refresh
    - on expired → `Đơn đã hết hạn` + `Tạo đơn mới`
  - Small note: `Tiền về là tự lên <plan>, kể cả khi bạn đã rời trang này.`
- **Right card — transfer info (copyable):**
  - Bank header: bank name (`VIETQR_BANK_CODE` → display name), account owner.
  - Rows: `Số tài khoản` (copy icon), `Số tiền` (copy icon), `Nội dung chuyển khoản`
    (`IELTS<orderCode>`, copy button, highlighted).
  - **Warning**: `GIỮ NGUYÊN nội dung này, đừng sửa hay thêm chữ` + helper line
    `Dùng nội dung đúng thì tiền vào là tự lên <plan>`.
  - Optional short "how to pay" steps: Mở app ngân hàng → Quét QR / chuyển khoản → Xác nhận.
- **Below (full width):**
  - Support pills/links: `Cần hóa đơn ghi tên công ty?`, `Chuyển rồi mà chưa được kích hoạt? → Nhắn Zalo`.
  - Small contact line.

**Data needed from backend:**
- `POST /api/v1/payments/create-order` returns: `order_code`, `package_code`,
  `amount_vnd`, `status`, `transfer_note`, `vietqr_url` ✅
- Also need: bank display name, account number, account holder name (currently only
  embedded in `vietqr_url`; better to return them in the response — small backend
  addition), and package benefit/expiry projection.
- Polling: `GET /api/v1/payments/orders/{orderCode}/status` every **3s** until
  `status === "PAID"` (backend returns `PENDING | PAID | CANCELLED | EXPIRED`).
- On `PAID`: show success state, refresh account (plan/credits), auto-redirect to
  `/dashboard` (or `/pricing`) after a short delay.
- Countdown: show an order expiry timer if backend exposes `created_at` / expiry
  (default 15 min; a `CANCELLED/EXPIRED` status stops polling).

**States:**
- Loading (creating order) → skeleton.
- Pending (waiting) → spinner + copy buttons.
- Paid → green success, stop polling.
- Expired/cancelled → expired card + `Tạo đơn mới`.
- Error (network/401) → retry / re-login.
- User leaves and returns → checkout page can be re-opened by order code (if still pending).


### S10 Account (`/account`)
- Email, role, plan/trial dates, credits, Google avatar.
- `Đăng xuất` → `POST /api/v1/auth/logout`.
- (Profile fields from login response / account endpoint — Gap.)

---

## 5. Auth flow

1. User clicks Google button → GSI `google.accounts.id.initialize({client_id})` →
   `response.credential` (id_token).
2. `POST /api/v1/auth/google { idToken, deviceFingerprint }` with
   `credentials: 'include'`. Response `{access_token, token_type, expires_in, role}`.
3. Store `access_token` in memory (not localStorage) + role; attach
   `Authorization: Bearer` on all API calls.
4. On 401: `POST /api/v1/auth/refresh` (cookie) → new access token; retry once.
   If refresh fails → `/login`.
5. `deviceFingerprint`: browser fingerprint (e.g. FingerprintJS) or a stable hash
   stored in localStorage.
6. Logout: `POST /api/v1/auth/logout` → clear state → `/`.

**Guest practice?** Backend requires auth for `/speaking/submit`. v1: guest CTA on
landing goes to `/login` with a toast "Đăng nhập để bắt đầu luyện miễn phí".

---

## 6. Component list

**Empty-space & motion policy (avoid dead/plain areas):**
- Never leave large blank regions — fill them with **brand-consistent animated
  decorations**: floating English letterforms (A, b, “Hello!”), IPA chips
  (`/iː/`, `/tʃæns/`), speech-bubble glyphs, and the product's waveform/mic mark.
- Use a small set of CSS keyframe animations (all subtle, low opacity, ~2–6s):
  `floatY` (floating letters), `floatX` (slow drift), `pulseRing` (mic ring),
  `wavebar` (animated equalizer bars), `shimmer` (skeletons), `fadeInUp` (entrance).
- **Empty states** get an illustration: soft green glow circle + pulse ring + SVG
  icon + animated waveform + one-line copy + a primary CTA.
- **Loading states** use animated shimmer skeletons (never a blank box).
- Brand watermark: oversized low-opacity SVG mark in a corner of hero/empty cards.
- Keep motion respectful: `prefers-reduced-motion` disables animations.

**Icon policy:** use a single stroke-style SVG icon set (e.g. Lucide / Heroicons
outline, 1.8px stroke, 24x24 viewBox) — no emoji anywhere in the UI. Icons are
decorative and inherit `currentColor`; sizes 15/18/26px via an `.ico` class.


| Component | Props (high level) | Notes |
| :--- | :--- | :--- |
| `AppShell` | children | sidebar (icon rail <1024px) + topbar |
| `Sidebar`, `BottomNav` | active route | quota + streak in sidebar |
| `QuotaChip` | used, limit, isPro | from account/history |
| `BandRing` | band, size, colorByBand | ring SVG |
| `CriterionChip` | label, score, active | FC/LR/GRA/PR |
| `Recorder` | maxSeconds, minSeconds, onComplete(blob) | MediaRecorder + Web Audio |
| `Waveform` | audioLevel/stream | canvas |
| `GradingStepper` | status | 4 steps |
| `TranscriptHighlighted` | transcript, mispronouncedWords[] | word color by score, tap word popover (score + IPA + detected phonemes) |
| `DetailTabs` | feedback, scores | Tiêu chí / Bài nói / AI sửa |
| `SampleAnswerCard` | targetBand, content | TTS buttons |
| `PreparationPanel` | question | tips + vocab placeholder + notes |
| `QuestionHeader` | part, question, onListen | TTS question |
| `HistoryItem` | submission | expandable |
| `PlanCard` | package, onPay | pricing |
| `VietQrModal` | order | image + status poll |
| `Toast`, `Modal`, `ConfirmDialog` | — | shared |

---

## 7. API contract usage

| Action | Endpoint | Notes |
| :--- | :--- | :--- |
| Login | `POST /api/v1/auth/google` | body `{idToken, deviceFingerprint}` |
| Refresh | `POST /api/v1/auth/refresh` | cookie, `credentials: include` |
| Logout | `POST /api/v1/auth/logout` | |
| Submit | `POST /api/v1/speaking/submit` | multipart `audio`, `ielts_part`, `question` → 202 `{job_id}` |
| Status | `GET /api/v1/speaking/status/{jobId}` | poll 2s; `{status, result}` |
| History | `GET /api/v1/speaking/history` | list |
| Create order | `POST /api/v1/payments/create-order?package_code=` | returns `order_code`, `vietqr_url`, `transfer_note` |
| Order status | `GET /api/v1/payments/orders/{orderCode}/status` | poll 3s |

Result shape (from worker → callback → `result_json`):
```
{
  "grading": {
    "scores": { "fluency_coherence", "lexical_resource",
                "grammatical_range_accuracy", "pronunciation", "overall" },
    "detailed_feedback": { ... },
    "sample_answer": { "target_band", "content" }
  },
  "acoustic_details": {
    "transcript": "...",
    "metrics": { "duration_seconds", "wpm", "total_pauses_over_1s",
                 "longest_pause_seconds", "average_pronunciation_score",
                 "mispronounced_words": [{word, score, detected_phonemes}] }
  }
}
```

---

## 8. States & error handling

- Loading skeletons for dashboard/history.
- Recorder permission denied → guidance toast.
- Upload errors (400/402/413/429) → specific messages.
- Grading FAILED → error card, "Thử lại" (quota refunded).
- 401 → refresh → retry → else logout to `/login`.
- Offline/network → retry affordance.

---

## 9. Known backend gaps

Priorities: **Recommended for Phase 5** = `/api/v1/me` (dashboard/account/sidebar data) and seed data for history; the rest can follow after the UI lands.

| Gap | Impact on UI | Proposed follow-up |
| :--- | :--- | :--- |
| No `GET /api/v1/me` (account/quota) | Dashboard quota/plan need data | **Recommended before Phase 5**: add account endpoint (role, plan_type, plan_expires_at, paid_credits, trial_ends_at, today's quota used/limit) — add `findByUserIdAndUsageDate` in `QuotaRepository`; fallback: compute quota from history count for today |
| No question bank | Practice/Mock need question text from user | Add `questions` table + endpoint |
| Single sample-answer level | Only one "Câu mẫu" | Extend DeepSeek schema for 6.0/7.0/8.0 |
| No TTS voices | "Nghe câu hỏi/Giọng giám khảo" | Web Speech API v1; backend TTS later |
| No progress aggregation | Heatmap/streak computed client-side | Add stats endpoint later |
| Mock session persistence | v1 in localStorage + submissions via API | Add `mock_sessions` table/endpoint |
| Phoneme breakdown text only | Tap-word popover shows `detected_phonemes` string | Structured phoneme list from worker |

---

## 10. Acceptance checklist (for this spec)

- [ ] Stack & routes approved (§1–2)
- [ ] Layout/design tokens approved (§3)
- [ ] Screen specs S1–S10 approved (§4)
- [ ] Auth flow approved (§5)
- [ ] Component list approved (§6)
- [ ] Error states approved (§8)
- [ ] Decide whether backend gaps §9 are done before or during Phase 5

After approval → begin Phase 5 implementation.
