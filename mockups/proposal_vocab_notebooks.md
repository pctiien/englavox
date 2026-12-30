# Proposal — New history empty-state animation + Vocabulary notebooks (for approval, not implemented)

Status: **proposal for approval — not implemented yet.**

Mockup: `mockups/proposal_vocab_notebooks.html` / `proposal_vocab_notebooks.png`

## 1. History empty state — new animation
- Replace the mic + pulsing ring + waveform (`EmptyIllustration`) on the History
  page with a “speaking-notes” illustration: rotating dashed rings, a small
  paper card with lines, and floating vocabulary chips (`take my mind off`,
  `on top of that`, `/θɪŋk/`, `come across`) plus drifting dots.
- Text: “Chưa có bài luyện nào / Luyện nói một câu hỏi bất kỳ — kết quả và các
  lần luyện sẽ được lưu ở đây.” + button “Luyện nói ngay”.
- CSS only (keyframes spin + float); respects reduced-motion (already global).

## 2. Vocabulary notebooks (“Sổ từ vựng”)

### Saving a phrase (sample answers)
- Each highlight phrase / “Cụm hay để lưu” chip keeps its download-style save
  icon; clicking opens **modal “Lưu vào sổ từ vựng”**:
  - phrase card (text + Vietnamese meaning),
  - list of the user’s notebooks with entry count + last saved date,
  - **AI suggestion badge** on the most suitable notebook (e.g. `make so many
    new friends` → notebook `Make friends & social`, reason: collocation with
    *friends*),
  - input “Tạo sổ mới…” pre-filled with the AI-suggested name + `+ Tạo`,
  - `Huỷ` / `Lưu vào sổ`.
- If the phrase is already saved, its chip shows the saved state (✓).
- AI notebook suggestion is derived from the phrase text + current question
  topic (a small deterministic mapping/heuristic, or optional LLM later); it is
  only a suggestion, the user confirms.

### Viewing saved notebooks
- New page **“Sổ từ vựng”** (route `/vocab`, linked from sidebar / account):
  - header: count of notebooks + number of phrases, `+ Tạo sổ mới`;
  - tabs per notebook (name + count), each tab lists entries:
    - `▶` play pronunciation (TTS),
    - phrase + Vietnamese meaning + source (corrected/upgraded sample, date),
    - `AI gợi ý` tag when AI suggested the notebook,
    - `Xoá`.
- Data (v1, localStorage):
  - `vocab_notebooks`: `[{id, name, aiSuggested, createdAt}]`
  - `vocab_entries`: `[{id, notebookId, phrase, meaning, source, question?, createdAt}]`
- Existing `saved_phrases` data migrates into a default notebook “Đã lưu” on
  first load.

## Files (after approval)
- `frontend/src/components/ui.tsx`: new empty-state illustration component.
- `frontend/src/app/(app)/history/page.tsx`: use new empty illustration.
- `frontend/src/lib/vocab.ts` (new): localStorage notebooks/entries + AI
  notebook suggestion heuristic.
- `frontend/src/components/SavePhraseModal.tsx` (new).
- `frontend/src/components/ResultPanel.tsx`: save button opens modal when
  `onSavePhrase` provided (fallback to old tick-only behavior).
- `frontend/src/app/(app)/vocab/page.tsx` (new) + sidebar link in AppShell.

## Open questions
1. Should the notebook entry also store the audio/time reference? (v1: text
   only; TTS plays on ▶.)
2. AI suggestion: is the simple name heuristic acceptable for v1, or should
   DeepSeek return `phrases[].notebook_suggestion` (schema change)?
3. Notebook sync across devices: localStorage for now (backend later)?
