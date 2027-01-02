# H2 Revision 3 — Type-Specific Practice Drills (Owner Review)

**Revision:** 1 of the drill proposal (supplements the approved H2 revision 2 set, PR #40).
**Date:** 2027-01-02.
**Status:** Awaiting owner approval. Design only — no product code, API, schema, quota, grading or worker contract change is included.

This proposal keeps **Sổ lỗi** and **Flashcard** as currently implemented. It changes only the
practice experience reached from “Luyện lỗi này”, based on the owner's direction that each mistake
type needs a different kind of practice:

- **Pronunciation:** practice the mispronounced word and a short chunk, then do a **short shadowing** step. Do not record the whole previous answer again.
- **Grammar:** practice with multiple-choice questions tied to the grammar error; a retry must use a different question set.
- **Vocabulary:** practice choosing/using the better phrase in context, not just recalling a definition.

The current implementation still follows the approved H2 revision 2 flow (same-question retry).
The type-specific drill route and content below are proposals until this set is approved.

## 1. Routes and entry points

| Surface | Proposed route / entry | Notes |
| --- | --- | --- |
| “Luyện lỗi này” on Sổ lỗi and Flashcard | Proposed `/practice?drill=<mistakeId>` | After approval, the CTA should route by mistake type: pronunciation → word/chunk drill; grammar → grammar drill; vocabulary → vocabulary drill. |
| Optional full-answer retry | Existing `/practice?retry=<sourceJobId>&fix=<mistakeId>` | Keep only as a secondary “Luyện lại cả câu” option if the owner still wants it. It is no longer the default for every type. |
| Source result | Existing `/history?view=<sourceJobId>` | The old grade and audio remain untouched. Drill answers do not replace the Speaking result. |
| Sổ lỗi / Flashcard | Existing `/mistakes`, `/flashcard` | Keep as implemented. No standalone grammar quiz on Flashcard; grammar practice lives in the drill flow after approval. |

**No new quota type or payment behavior.** The proposed drills reuse the existing pronunciation
check (or its additive extension) and do not consume a Speaking grading turn. The original result,
scores, rubric and history record stay unchanged.

## 2. Pronunciation flow (D1, D2, D8, M1, M4)

Four short steps, only for the target sound:

1. **Hear & distinguish:** listen to a minimal pair (for example *think* / *sink*) and choose what was heard. This trains the ear before production.
2. **Say the word:** record only the mispronounced word with the existing Check Pronunciation-style phoneme feedback.
3. **Use a short chunk:** move to a 2–3 word chunk from the learner's own answer, for example “I think that…”, instead of re-recording the whole answer.
4. **Short shadowing:** listen to a 2–3 second model of that chunk, repeat it immediately, then replay the learner's own attempt. The mockup shows a short model phrase, not a model answer.

The target chunk is selected from the mistaken word and the source result. On retry, use another
word/chunk with the same target sound (for example *thank* or *three* for /θ/) so the learner does
not memorize one item.

**Technical open decision for shadowing:** the current Check Pronunciation API explicitly accepts a
single word. Automated phrase-level phoneme feedback therefore needs either:

- an additive extension for short chunks (new phrase-check mode); or
- a no-score fallback: listen → repeat → playback/self-check, without automatic phoneme scoring.

The mockup shows the desired UX; it does not assume which backend option is chosen. The owner has
approved including short shadowing in the design. H2.6 full model-answer shadowing remains P1 and is
out of scope.

## 3. Grammar flow (D3, D4, D7, M2)

- **Minimal contrast:** show two sentences that differ only in the grammar point. For example “I visited…” versus “I have visited… last weekend”. The learner chooses the correct one and sees a short reason.
- **Error surgery:** in the original sentence, the learner identifies the wrong fragment and selects the correction. This is more active than choosing among four unrelated answers.
- **Guided rewrite:** after recognition, the learner can choose the best rewrite (MVP) or write a short answer if a future grading path exists.
- **Different set on retry:** each drill is part of a set (A/B/…). A retry must use a different set, not the same questions. The board shows “Bộ A” with a note that the retry uses “Bộ B”.
- **Short sets:** 2–3 questions per set, with a short completion summary. One drill is a signal, not proof of mastery.

## 4. Vocabulary flow (D5, D6, M3)

**Sentence upgrade** is the recommended exercise:

1. Show the learner's sentence with the weak phrase highlighted.
2. Ask which phrase is more natural/accurate for the intended meaning. Use the original phrase, the suggested upgrade, and plausible distractors. For example: “very interesting” → “really rewarding”.
3. After the answer, explain the nuance briefly (`rewarding` = đáng giá, bổ ích) and why the original is weaker.
4. In the next question, use the target phrase in a **new sentence/context**. The same phrase must be chosen again, so the learner cannot just remember the position of the answer.
5. On retry, use different contexts and different distractor positions.

This practices lexical choice and nuance, not isolated definitions. The phrase still remains in
Flashcard SRS for spaced review; the drill does not replace the SRS card.

## 5. Drill content source (open implementation decision)

The current H2 data gives structured grammar corrections (`original_sentence`, `corrected_sentence`)
and vocabulary upgrades (`original`, `suggested`). Those provide real source material, but a bank
of additional contexts/questions is needed for “different set on retry”.

Options:

1. **Curated bank** keyed by grammar pattern/skill and vocabulary upgrade: deterministic, quality-controlled, no runtime AI cost; slower to expand.
2. **Generated offline and reviewed/cached:** creates variants for many mistakes but needs editorial review.
3. **Generated at drill time by AI:** most flexible but adds cost/latency and variability; not recommended for the first implementation.

Recommended first implementation: curated bank for common grammar patterns and vocabulary upgrades,
with the learner's own sentence as one context; add a cached/offline generated set only where the
bank has no coverage. The drill screen must show a clear empty state when no question exists rather
than inventing a question. No opaque model is used to choose the one-fix item itself.

## 6. States, accessibility and responsive rules

- **Loading:** skeleton of the current drill card; keep the result/history reachable.
- **Empty:** “Chưa có câu cho lỗi này”; offer Sổ lỗi. Never invent a question.
- **Error:** retry the drill load; the original Speaking result and quota are unaffected.
- **Feedback:** visible `aria-live` text for correct/incorrect and for shadowing completion. Do not rely on colour alone.
- **Keyboard:** options are buttons, arrow/Enter/Space work as expected, and the record control has a full accessible name.
- **Touch:** rating/answer/record targets are at least 44×44px on mobile; the four pronunciation steps stack vertically.
- **Reduced motion:** skeleton shimmer and waveform animation respect reduced-motion preferences.
- **Mobile:** M1–M4 show the audio step and short shadowing without requiring the desktop two-column layout.

## 7. Board manifest

Desktop (shell = Luyện nói, except D9 static states):

| Board | File | State |
| --- | --- | --- |
| D1 | `englavox_h2drill_d1-pronunciation-listen-word.png` | Pronunciation: hear minimal pair → say the word |
| D2 | `englavox_h2drill_d2-pronunciation-shadowing.png` | Pronunciation: phoneme result + short shadowing |
| D3 | `englavox_h2drill_d3-grammar-minimal-contrast.png` | Grammar: minimal-contrast question (set A, 1/3) |
| D4 | `englavox_h2drill_d4-grammar-feedback.png` | Grammar: feedback + error surgery + next question |
| D5 | `englavox_h2drill_d5-vocabulary-sentence-upgrade.png` | Vocabulary: sentence-upgrade question |
| D6 | `englavox_h2drill_d6-vocabulary-feedback.png` | Vocabulary: feedback + target phrase in a new context |
| D7 | `englavox_h2drill_d7-drill-complete.png` | Drill completion, next set and Sổ lỗi/Flashcard links |
| D8 | `englavox_h2drill_d8-pronunciation-shadowing-dark.png` | Pronunciation short shadowing, dark |
| D9 | `englavox_h2drill_d9-drill-states.png` | Loading, empty and error states |

Mobile:

| Board | File | State |
| --- | --- | --- |
| M1 | `englavox_h2drill_m1-pronunciation.png` | Pronunciation: phoneme result + short shadowing |
| M2 | `englavox_h2drill_m2-grammar.png` | Grammar: minimal-contrast question |
| M3 | `englavox_h2drill_m3-vocabulary.png` | Vocabulary: sentence-upgrade question |
| M4 | `englavox_h2drill_m4-pronunciation-dark.png` | Pronunciation short shadowing, dark |

## 8. Verification

- 13/13 artboards captured from `englavox_h2_practice_drills_mockups.html`.
- 8 desktop shells and 4 mobile shells mounted; D9 is the intentional static states board.
- 0 empty apps, 0 broken images, 0 placeholder text (`undefined`/`NaN`), 0 horizontal overflow, 0 runtime exceptions.
- Visual review covered pronunciation (including short shadowing), grammar, vocabulary, completion and states on desktop and mobile; dark was reviewed for pronunciation.
- Design-only: no product code, API, schema, quota, SRS data or grading fixture was changed by this review set.

## 9. Owner decisions requested

1. Approve the type-specific drill direction and route `/practice?drill=<mistakeId>` (or choose a different route).
2. Choose the short-shadowing technical path: additive phrase-check support or listen-and-repeat self-check.
3. Choose the grammar/vocabulary question source: curated bank, offline-reviewed bank, or a later AI-assisted option.
4. Confirm whether full-answer focused retry stays as a secondary “Luyện lại cả câu” action.

## 10. Implementation note (2027-01-02)

The merged design was implemented with a deterministic bank + structured-evidence fallback and no
runtime AI. Shadowing word-match uses the existing browser Web Speech API (the same capability used
by roleplay), with the listen/repeat/self-check fallback when recognition is unavailable; no
fabricated score is shown. The phrase-level pronunciation-check worker contract is unchanged. The
default drill route is `/practice?drill=<mistakeId>&set=A|B`; full-answer retry remains secondary.
