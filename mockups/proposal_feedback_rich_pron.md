# Proposal — Richer feedback text + stock mic icon (for approval, not implemented)

Status: **proposal for approval — not implemented yet.**

Goal (from user feedback):
1. In the "Nhận xét" (feedback) and "Sửa" (fixes) panels, words and IPA
   transcriptions should be formatted: **bold or italic and coloured** so the
   key vocabulary / pronunciation stands out.
2. Replace the 🎤 emoji button with a **stock microphone icon** (SVG), and move
   it **up next to the word / IPA** (in the card header line), e.g.
   `Phát âm  think /θɪŋk/  [mic]` — click the icon to open the practice modal.
   Remove the bottom "Luyện phát âm" button.

---

## 1. Rich-text formatting rules (feedback + fixes)

| Content | Format | Colour |
| :--- | :--- | :--- |
| IPA transcription (`/θɪŋk/`, `/hæv/`, `/eɪ/`, `/θ/`) | italic, serif, semibold | brand green `#128A3E` |
| English word/phrase quoted in explanation (`'studying'`, `'by shooting'`, `'come across'`) | italic, bold | vocabulary blue `#2563EB` |
| Grammar fix target (`study → studying`) | bold | grammar purple `#6D28D9` for original, green for corrected |
| Vocabulary fix (`original → suggested`) | bold, `original` line-through red, `suggested` bold green | — |
| Key numbers (WPM, 78/100, 62) | bold | ink |

How: add a small `renderRichText(text)` helper that tokenises a feedback string
and wraps IPA-like patterns (`/.../` containing IPA chars) and quoted English
tokens in styled `<span>`/`<em>`. Used in:
- `FeedbackBlock` strengths / weaknesses / tip / summary
- pronunciation card `issue` text
- vocabulary/grammar `context_explanation` / `explanation`

## 2. Pronunciation card layout

Before:
```
[Phát âm] think /θɪŋk/
Bạn phát âm thành /eɪt/ thay vì /θɪŋk/ ... 
[🎤 Luyện phát âm]
```

After:
```
[Phát âm] think /θɪŋk/                 [mic icon]
Bạn phát âm thành /eɪt/ thay vì /θɪŋk/ ...
```
- The owner-approved `issue` text is exactly two sentences: one general error sentence
  ("Bạn phát âm thành … thay vì …") plus one "Hãy luyện …" fix sentence. The middle
  phoneme-by-phoneme breakdown was removed on 2026-12-31; the AI grading prompt now
  produces this two-sentence form and the UI hides any such middle sentence in older results.
- The mic is a stock SVG (same shape as the app's `MicIcon`: rounded
  capsule + arc + stand), inside a 30px circular green-soft button, placed at
  the right end of the card header (next to the word/IPA).
- `title` / `aria-label`: "Luyện phát âm {word}".
- Clicking it opens the same `PronunciationModal` as before (unchanged).
- Remove the bottom "🎤 Luyện phát âm" button from both the pronunciation
  criterion list and the Sửa tab.
- Grammar / vocabulary cards keep their text as-is (already bold/coloured for
  original → corrected).

## 3. Files that would change (after approval)
- `frontend/src/components/ResultPanel.tsx`:
  - add `renderRichText` (IPA italic green, quoted English italic blue),
  - pronunciation cards: header mic icon + `aria-label`, remove bottom button,
  - apply rich text in `FeedbackBlock`, pronunciation `issue`, vocabulary
    `context_explanation`, grammar `explanation`.
- No backend / worker schema changes.
- Verify with `tsc`, `next build`, browser screenshots.

## 4. Mockup assets
- `mockups/proposal_feedback_rich_pron.html`
- `mockups/proposal_feedback_rich_pron.png`
