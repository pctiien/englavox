# Proposal — AI4IELTS-style "chấm chữa" layout for the Speaking practice result

Status: **approved and implemented** (ResultPanel, practice page, history detail, DeepSeek schema).

Reference: the saved AI4IELTS Writing "Evaluation Details" page
(`~/Downloads/... Writing History - AI4IELTS.html`), studied via DOM + CSS.

---

## 1. What AI4IELTS does (observed)

Layout (desktop):

```
┌──────────────────────────────────────────────────────────────────────┐
│  ← Back        Evaluation Details                     Created At     │
├───────────────────────────────────────────┬──────────────────────────┤
│  PROMPT (question) + Redo                 │  (collapse / resize)     │
│  Essay card: "Word count: 278"            │                          │
│   · repeated-word pill: "You used cause 4 │                          │
│     times · See alternatives ›"           │                          │
│   · toggle "Show fixes" (wand icon)       │                          │
│   · essay text with inline highlights:    │                          │
│     – grammar errors (purple bg + border) │                          │
│     – vocabulary issues (blue bg+border)  │                          │
│     – upgrades / coherence (amber)        │                          │
│     – corrections shown inline (green)    │                          │
│   · hover/click a highlight               │                          │
├───────────────────────────────────────────┤                          │
│  OVERALL SCORE  7.0 ±0.5   [Target Reached]│ OVERALL SCORE / criteria │
│  [TR 7.0][CC 7.0][LR 7.0][GRA 7.0 ●]      │ are shown inline as a    │
│  Tabs: Feedback | Fixes (3)               │ segmented control with   │
│   – criteria listed INSIDE the panel:     │ score badges + a dot      │
│     Sentence Structure Variety 7.0         │ icon per criterion       │
│     Complex Sentence Usage 7.0             │                          │
│     Grammar Accuracy  2 to fix  7.0        │                          │
│     Punctuation Accuracy 6.5              │                          │
│   – "Fixes (3)" lists each fix             │                          │
│   – "Ask the assistant" suggestion chips   │                          │
│   – Deep Analysis (topic, vocab, ideas…)   │                          │
├───────────────────────────────────────────┤                          │
│  Sample Essay / higher-band essays (7.5, 8.0) with +0.5/+1.0        │
└───────────────────────────────────────────┴──────────────────────────┘
```

Key ideas to borrow:

1. **Content in the centre, grading on the right column** — the user's answer
   is the primary object; grading/feedback lives in a side panel.
2. **Criteria inside the grading panel** — the 4 criteria are not a separate
   top row; they are a segmented control with score badges at the top of the
   grading panel, and the selected criterion's detail below.
3. **All errors marked inline in the answer text** — not only pronunciation:
   grammar, vocabulary, pronunciation, each with its own colour, clickable.
   A "Show fixes" toggle switches to showing corrections.
4. **"Fixes (N)" count** — how many fixes exist; clicking a fix focuses the
   corresponding highlighted span in the text.
5. **Overall score card** — big band + ±0.5 + target badge.
6. **Repeated words / repeated issues** teaser.

---

## 2. How it maps to our Speaking result (data we already have)

| AI4IELTS element | Our data | Notes |
| :--- | :--- | :--- |
| Overall score | `grading.scores.overall` | ✅ |
| Criteria tabs | `fluency_coherence`, `lexical_resource`, `grammatical_range_accuracy`, `pronunciation` | ✅ |
| Inline grammar errors | `detailed_feedback.grammatical_range_accuracy.grammar_corrections[]` (`original_sentence`, `corrected_sentence`, `explanation`) | ✅ but `original_sentence` is a whole sentence, not a span → highlight by locating the original text in transcript (fallback: show in fix list) |
| Inline vocabulary issues/upgrades | `detailed_feedback.lexical_resource.upgraded_vocabulary[]` (`original`, `suggested`, `context_explanation`) | ✅ `original` is a word/phrase → highlight the phrase in transcript |
| Inline pronunciation errors | `acoustic_details.metrics.mispronounced_words[]` (`word`, `score`, `ipa`) | ✅ already inline, keep |
| Fixes (N) | total = g.vocab + grammar + pronunciation items | ✅ |
| Feedback text per criterion | `strengths`, `weaknesses`, `actionable_tip`, pronunciation `summary` + `priority_words_to_practice` | ✅ |
| Sample essay / higher band | `sample_answer` (one) | ✅ single |
| Word count | n/a (speaking) → we show `duration`, `wpm`, `pauses` instead | ✅ |

**Gap:** our data doesn't have per-character spans for grammar errors; the
grammar correction `original_sentence` can be matched against the transcript
by exact (or case-insensitive) text search. When it doesn't match, the fix
stays in the Fixes list only (no inline highlight). Vocabulary `original`
(short word/phrase) can be matched the same way.

---

## 3. Proposed layout for Speaking result

### Desktop (≥1024px) — two columns inside the result area

```
┌──────────────────────────────────────────────┬─────────────────────────────┐
│  QUESTION + Part badge / topic               │  OVERALL SCORE              │
│  ┌────────────────────────────────────────┐  │    6.5   (±)  [band]        │
│  │ 🎤 audio player (your recording)       │  │  [Trôi chảy 6.5][Từ vựng …]  │
│  │   0:42 · WPM 128 · Pauses 2            │  │  [Ngữ pháp …][Phát âm 6.0 ●] │
│  ├────────────────────────────────────────┤  │                             │
│  │ "Bài nói" — transcript with ALL fixes: │  │  Tabs:  Nhận xét | Sửa (N)  │
│  │   • pronunciation (red/amber) + IPA    │  │  ─────────────────────────  │
│  │   • grammar spans (purple bg)          │  │  ▸ Tiêu chí đang chọn:     │
│  │   • vocabulary spans (blue bg)         │  │    Từ vựng 6.5              │
│  │   toggle [Hiện lỗi] | [Hiện gợi ý sửa] │  │    Điểm mạnh …              │
│  │                                        │  │    Cần cải thiện …         │
│  │ hovering/clicking a span highlights it  │  │    Tip box                 │
│  │ in the Fixes panel and vice versa      │  │  ▸ Fixes list:              │
│  └────────────────────────────────────────┘  │   1. Grammar: … → …         │
│                                              │   2. Vocab: … → …           │
│                                              │   3. Pronunciation: word /… │
│                                              │  (click a fix → scroll/hi   │
│                                              │   highlight the span)       │
│                                              │                             │
│                                              │  [Nghe mẫu] [Nghe chậm]      │
│                                              │  Câu mẫu (Band 6)            │
└──────────────────────────────────────────────┴─────────────────────────────┘
```

### Mobile / narrow (<1024px)
Single column: question + transcript first, grading panel below (criteria
tabs, fix list, sample). Transcript is the central object; the grading panel
stacks underneath.

### Marker colours (borrowed from AI4IELTS, adapted to our palette)

| Issue type | Mark in text | Colour |
| :--- | :--- | :--- |
| Pronunciation | underline + IPA pill | red `<50` / amber `50–74` / green `≥75` (existing scale) |
| Grammar | **background + bottom border** | purple `#7C3AED` 16% bg, 68% text |
| Vocabulary | background + bottom border | blue `#3B82F6` 16% bg |
| Selected / focused | 2px ring outline | brand green `#16A34A` |

A small legend sits under the transcript (only 3 swatches: Phát âm / Ngữ pháp / Từ vựng).

### "Sửa (N)" fixes list
- N = number of all fixes (pronunciation words + grammar corrections + vocab upgrades).
- Each item: category chip, original → corrected (green), short explanation.
- Clicking an item highlights and scrolls to the corresponding span in the
  transcript; clicking a span highlights the fix item.
- Toggle **"Hiện gợi ý sửa"** (like AI4IELTS "Show fixes") switches the
  transcript between showing only error marks and showing inline corrections
  (corrected text in green right after the span).

### Criteria inside the grading panel
- Segmented control `[Trôi chảy 6.5] [Từ vựng 6.5] [Ngữ pháp 6.0] [Phát âm 6.0]`
  at the top of the right panel (like AI4IELTS TR/CC/LR/GRA), each with a
  small dot when it has fixes.
- Selecting one shows: strengths / weaknesses / actionable tip (existing
  `FeedbackBlock` content, new typography).
- Criteria are no longer a separate row above the tabs.

### "Câu mẫu" — moved out of the grading panel to a section BELOW

"Câu mẫu" is not a criterion, so it no longer lives in the right-panel tabs. It becomes a
full-width card below the two-column area, with 2 horizontal sub-tabs:

1. **Câu mẫu đã sửa lỗi** — the user's own answer with the errors (grammar, vocabulary,
   pronunciation) fixed, corrections highlighted in green, meaning kept intact
   ("Giữ ý của bạn"). TTS "Nghe bản đã sửa".
2. **Câu mẫu nâng band** — a higher-band model answer (target band badge), rewritten to
   show a higher-band way to answer the same question. TTS "Nghe mẫu / Nghe chậm".

Right panel tabs therefore become only: **Nhận xét** | **Sửa (N)**.

**Note cụm hay / từ vựng hay (mới).** Trong cả 2 câu mẫu, các cụm đáng học được note
riêng — tô nền vàng nét đứt, bấm để lưu (đổi sang nền xanh ✓ Đã lưu). Dưới câu mẫu có
danh sách "Cụm hay để lưu (bấm để lưu)" với nghĩa tiếng Việt ngắn + nút ✦ Lưu:
- Corrected: `take my mind off` (quên chuyện buồn phiền), `go somewhere new` (đi đâu đó mới mẻ)
- Upgraded: `unwind and recharge`, `take my mind off work`, `come back refreshed`

Lưu cụm vào đâu: **localStorage** (`saved_phrases`) cho v1, có thể nối sang mục
"Sổ từ vựng" sau này; bấm lại để bỏ lưu.



Data implication: the DeepSeek output schema currently has a single
`sample_answer {target_band, content}`. To support both tabs we need to extend the
schema (e.g. add `corrected_answer` alongside `sample_answer`), or derive the
"corrected" version from the transcript + grammar_corrections/upgraded_vocabulary
(less faithful). *Proposal:* extend the DeepSeek schema with a second field
`corrected_answer` (same ideas, errors fixed) — small prompt change, keep `SYSTEM_PROMPT`
static.

### What happens to existing tabs
Current tabs `Tiêu chí | Bài nói | AI sửa | Câu mẫu` → replaced by:
- Left: the answer card with the transcript (formerly "Bài nói").
- Right panel tabs: `Nhận xét` (criteria detail) | `Sửa (N)` (fixes list). `Câu mẫu` moves to the section below.
- Pronunciation modal still opens when clicking a pronunciation span.

---

## 4. Scope & non-goals (proposal)

In scope (if approved):
- Rework `ResultPanel` into `EvaluationDetails` layout (two columns: answer
  card + grading panel) per this proposal.
- Inline marking of grammar + vocabulary + pronunciation errors in the
  transcript, colour-coded, hover/click cross-linking with the Fixes list.
- Criteria segmented control with dots + detail inside grading panel.
- Remove the old separate criteria row/tabs; keep pronunciation modal,
  sample answer (now inside grading panel or below), GradingWait unchanged.
- Toggle "Hiện gợi ý sửa" showing inline corrections.

Out of scope (not in our data today):
- AI4IELTS "Deep Analysis" (topic analysis, ideas, upgrade sentences) — not in
  our DeepSeek schema.
- Multiple higher-band sample essays (7.5 / 8.0) — we have one sample answer.
- "Ask the assistant" chips — no chat assistant endpoint.
- Repeated-word teaser — could be computed client-side but optional.

---

## 5. Open questions for approval

1. Keep the Practice page's right column (forecast question list) — the
   result replaces the left column and keeps the forecast list on the far
   right (3 columns) or does the result take full width while shown?
   *Proposal:* when a result is shown, the layout becomes
   `[answer + grading]` full width (forecast list collapses under/hidden),
   like AI4IELTS where the content is centred.
2. Do we keep the per-criterion "Tiêu chí" detail in the right panel as tabs
   `Nhận xét`/`Sửa (N)`/`Câu mẫu`, or mirror AI4IELTS exactly with "Feedback" +
   "Fixes (N)" only? *Proposal:* 3 tabs (Câu mẫu separately).
3. Inline grammar highlighting requires matching `original_sentence` to
   transcript text — approve the "match if found, otherwise list-only"
   fallback?
