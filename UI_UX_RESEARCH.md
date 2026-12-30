# UI_UX_RESEARCH.md — IELTS Speaking UI/UX Research (for Phase 5)

Research compiled from product screenshots (Luyennoi.com, Eliospeak.com), public app
listings/docs (ELSA Speak, Lingovea Fluency, IELTS Speaking: AI Examiner, Fluencia,
iPraxis), and the Speak & Improve (Cambridge) speaking-practice tool.

Purpose: decide the screens and components for the Phase 5 frontend of this project.

---

## 1. Sources reviewed

- **Luyennoi.com** (6 screenshots): practice page, home, pricing, mock-test list, test result, test config modal.
- **Eliospeak.com** (9 screenshots): landing, promo, topic library, mock-test intro, mock dashboard, recording, grading-in-progress, result, practice screen.
- **ELSA Speak** (help center + blog): 5-tab navigation (Today / Learn / Coach / Explore / Progress), AI roleplay, assessment summary, history replay.
- **Lingovea Fluency** (help): pronunciation scoring model — overall / accuracy / completeness / fluency / prosody, color-coded word breakdown, tap-a-word sound breakdown, compare to original.
- **IELTS Speaking: AI Examiner** (App Store): full mock (Part 1/2/3), examiner accent choice, score report with 4 criteria + transcript quotes, 7-day adaptive training plan, audio replay + timestamped transcript.
- **Fluencia / IELTS Speaking Practice Test** (App Store): mock test, band estimate, line-by-line error highlighting, model answers, progress over time.
- **iPraxis** (App Store): phoneme-level word breakdown, full mock, real-question library, high-band model answers per band level.
- **Speak & Improve** (Cambridge): free L2 English speaking practice research tool (feedback per utterance).

---

## 2. Recurring patterns across all products

### 2.1 Navigation shells

| Pattern | Who uses it | Notes for us |
| :--- | :--- | :--- |
| Left sidebar (desktop web) | Luyennoi, Eliospeak | Our app is web-first → sidebar is the default |
| Bottom nav (mobile) | ELSA (Today/Learn/Coach/Explore/Progress) | Use a responsive bottom bar on mobile |
| Top bar: logo, breadcrumb, "Báo lỗi" | Luyennoi, Eliospeak | Keep a slim top bar + breadcrumb |

Navigation items that recur: **Practice/Home**, **Mock test**, **Topic library (Kho đề)**, **History/Progress**, **Account/Pricing**.

### 2.2 The "practice a single answer" screen (the core screen)

Every product converges on the same layout — left = your attempt, right = AI help:

1. **Question header**: part badge (`Part 1`), question text, audio-play question (TTS), "listen" button.
2. **Recorder**: big mic button, live waveform, countdown timer, "min length" hint
   (Eliospeak: `Tối thiểu 8 giây và 15 từ`, `0:04 / 0:45`), auto-submit toggle.
3. **Progress / grading state**: spinner + `Đã gửi, đang bắt đầu chấm...`; status steps
   (`PROCESSING_AUDIO` → `GRADING_LLM` → `COMPLETED`).
4. **Result panel**:
   - **Overall band** in a ring/badge (big number, color-coded).
   - **4 criteria chips**: Trôi chảy (FC), Từ vựng (LR), Ngữ pháp (GRA), Phát âm (PR).
   - **Transcript with inline highlighting**: mispronounced words underlined/colored,
     IPA shown, severity 3-level (`lỗi phụ / lỗi nhẹ / lỗi nặng` — Luyennoi).
   - **Criterion detail**: strengths / weaknesses / actionable tip.
   - **Fixes**: grammar corrections (original → corrected → explanation),
     upgraded vocabulary, priority words to practice.
   - **Model answer** (sample answer) at a target band, with "nghe mẫu / nghe chậm".
5. **Right-side helper panel** (Luyennoi): tabs `AI hỗ trợ` / `Bảng vàng`; buttons
   `Cho mình câu mẫu`, `Từ vựng chủ đề`, `Ghi chú - tạo câu mẫu`, phoneme practice input.
6. **Actions**: `Nói lại`, `Xong →`, `Cải thiện câu này`, `Shadowing câu này`, `Chia sẻ`.

### 2.3 The mock-test flow

All IELTS apps model the real exam: **Part 1 (4–6 short questions, 4–5 min) → Part 2
(cue card, 1 min prep, 2 min talk) → Part 3 (discussion, 4–5 min)**, 11–14 min total.

- Config modal before starting (Luyennoi, Eliospeak): number of questions, examiner
  voice/accent, hands-free toggle, time limit per question.
- During the mock: countdown per question, hidden question text (Eliospeak
  `Chữ câu hỏi đang ẩn` + `Hiện chữ`), progress `Câu 1/6`.
- Examiner accents: Eliospeak has 8 voices (4 US, 4 UK); AI Examiner has
  UK/US/AU/IN/International.
- Results: "Bảng cả bài" (overall) + per criterion + per-criterion history.
- History: `Thi thử` list (band, date, 4 criteria) → expandable detail.

### 2.4 Progress / gamification

- **Heatmap** (GitHub-style) of days practiced (Luyennoi home, mock-test page).
- **Streak** counter + "rủ bạn giữ streak" (Luyennoi, Eliospeak).
- **Daily quota** widget: `0 câu hôm nay / mục tiêu 25` (Luyennoi), `25 lượt chấm miễn phí` (Eliospeak).
- **Achievements / leaderboard** (ELSA Progress tab).

### 2.5 Pronunciation feedback specifics

- **Color scale**: green 85–100, amber 65–84, red <65 (Lingovea).
- **Word-by-word coloring** of the transcript; tap a word → phoneme breakdown + tip
  (Lingovea paid, iPraxis).
- **Sub-scores**: accuracy, completeness, fluency, prosody (Lingovea); Luyennoi:
  `chính xác / trôi chảy / ngữ điệu / dễ hiểu`.
- **Connected speech / linking**: `Nối âm`, e.g. `because_I`, `evening_I` (Eliospeak).
- **Pause meter** (Luyennoi): a slider `4 5 6 7 8 9` with a marker.
- **Model audio**: listen to correct pronunciation, slow mode.

### 2.6 Landing page pattern

All: hero headline + subheadline + primary CTA + social proof (numbers) +
pricing/promo + "how it works" + FAQ + footer.
Eliospeak is a strong reference: hero ("Luyện nói IELTS. Sửa từng âm sai."), CTA
`Thử ngay, không cần đăng nhập`, stats bar (810 questions / 24 Cambridge tests /
8 voices / 25 free gradings), promo block, topic library, mock-test intro,
pricing, footer.

---

## 3. Mapping to our backend (what data exists)

| UI element | Backend field / endpoint | Status |
| :--- | :--- | :--- |
| Overall band | `grading.scores.overall` | ✅ |
| 4 criteria scores | `grading.scores.{fluency_coherence, lexical_resource, grammatical_range_accuracy, pronunciation}` | ✅ |
| Criterion strengths/weaknesses/tips | `grading.detailed_feedback.*` | ✅ |
| Grammar corrections | `detailed_feedback.grammatical_range_accuracy.grammar_corrections` | ✅ |
| Upgraded vocabulary | `detailed_feedback.lexical_resource.upgraded_vocabulary` | ✅ |
| Priority pronunciation words | `detailed_feedback.pronunciation.priority_words_to_practice` | ✅ |
| Sample answer | `sample_answer.{target_band, content}` | ✅ (1 level only) |
| Transcript + mispronounced words | `acoustic_details.transcript`, `acoustic_details.metrics.mispronounced_words` (word, score, detected_phonemes) | ✅ |
| WPM / pauses / pronunciation score | `acoustic_details.metrics.{wpm, total_pauses_over_1s, longest_pause_seconds, average_pronunciation_score}` | ✅ |
| Status polling | `GET /api/v1/speaking/status/{jobId}` → PENDING/PROCESSING_AUDIO/GRADING_LLM/COMPLETED/FAILED | ✅ |
| History list | `GET /api/v1/speaking/history` | ✅ (list only) |
| Submit audio | `POST /api/v1/speaking/submit` (multipart) | ✅ |
| Auth | `POST /api/v1/auth/google` + refresh cookie | ✅ |
| Payment | `POST /api/v1/payments/create-order`, `GET /api/v1/payments/orders/{code}/status` | ✅ |
| Quota / trial | enforced server-side; daily 3 free | ✅ |

**Gaps to consider (not blocking):**

- **Topic/question library** (kho đề) — no DB table yet; questions are passed by client.
- **Multiple sample-answer levels** (6.0/7.0/8.0) — DeepSeek currently returns one.
- **Examiner TTS voices** — no TTS in backend (could use browser Web Speech API).
- **Progress aggregation** (heatmap/streak) — compute client-side from history.
- **Per-sound breakdown** (phoneme-level UI) — worker returns `detected_phonemes`
  text; a structured phoneme list would need a small worker change.
- **Mock test orchestration** — backend is single-question; a full mock is a frontend
  flow making multiple `submit` calls.

---

## 4. Recommended screens for Phase 5

1. **Landing** — hero + stats + how it works + pricing/FAQ (public, no auth).
2. **Auth** — Google sign-in button + silent refresh; device fingerprint.
3. **Home/Dashboard** — today's quota, streak, heatmap, quick practice (Part 1/2/3),
   recent history.
4. **Practice** — question header, recorder (timer + waveform), grading states,
   result panel (band ring + 4 chips + transcript highlighting + detailed feedback +
   sample answer), helper panel (sample/vocab), `Nói lại` / `Xong`.
5. **Mock test** — setup modal (questions count, voice, time limit) → guided Part 1/2/3
   flow → final score report.
6. **History** — list of submissions with band + expandable detail (reuse result panel).
7. **Pricing** — package cards (CREDIT_10/30/PRO_MONTHLY) → VietQR modal + status poll.
8. **Account** — profile, plan/trial, credits, logout.

---

## 5. Design-system notes

- Colors: overall band color scale (green ≥ 7, amber 5–6.5, red < 5); pronunciation
  word scale green/amber/red as Lingovea.
- Typography: clean sans; big band numbers.
- Components: `CriterionChip`, `BandRing`, `TranscriptHighlighted`, `Recorder`,
  `StatusStepper`, `Tabs`, `Modal`, `PlanCard`, `QuestionCard`.
- Responsive: sidebar on desktop, bottom nav on mobile.
- Language: UI copy in English (project convention); feedback content is Vietnamese
  from DeepSeek (already).

---

## 6. References

- Luyennoi.com screenshots (user-provided).
- Eliospeak.com screenshots (user-provided).
- ELSA Speak help: https://help.elsaspeak.com/en/articles/877247-general-navigation-guide-for-elsa
- ELSA AI roleplay: https://intercom-help.eu/elsa-eu/en/articles/877401-ai-chats-ai-roleplays
- ELSA blog (new app): https://blog.elsaspeak.com/en/discover-the-new-elsa-speak-experience/
- Lingovea pronunciation scoring: https://fluency.lingovea.com/help/practice/pronunciation-scoring
- IELTS Speaking: AI Examiner: https://apps.apple.com/ph/app/ielts-speaking-ai-examiner/id6781185499
- Fluencia / IELTS Speaking Practice Test: https://apps.apple.com/us/app/ielts-speaking-practice-test/id6764487329
- iPraxis: https://apps.apple.com/tw/app/ipraxis-ai%E9%9B%85%E6%80%9D%E5%8F%A3%E8%AF%AD%E9%99%AA%E7%BB%83/id6760452182
