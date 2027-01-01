# IELTS_COACH_RESEARCH_2027.md — From AI Speaking Grader to AI IELTS Coach

**Status:** Research and product direction; proposed, not implemented.
**Date:** 2027-01-01
**Scope:** EnglaVox IELTS Speaking product: frontend, Spring Boot backend, Python AI worker, content and monetization.
**Related:** [IELTS_COACH_BACKLOG_2027.md](./IELTS_COACH_BACKLOG_2027.md), [ARCHITECTURE.md](./ARCHITECTURE.md), [PROJECT_REQUIREMENTS_ROADMAP.md](./PROJECT_REQUIREMENTS_ROADMAP.md).

> This document preserves the market research and product analysis behind the next-five-direction plan. It does not authorize schema, quota, pricing or AI-contract changes by itself. Those need owner approval as described in `AGENTS.md`.

---

## 1. Executive summary

EnglaVox already has an unusually strong **assessment layer** for an early-stage IELTS product: four-criterion grading, Vietnamese feedback, a corrected answer, IPA/pronunciation support, and a self-hosted acoustic pipeline (WhisperX + phoneme GOP). The call-room roleplay experience adds a distinctive, low-friction voice interface.

The main bottleneck is not the number of screens or the number of practice modes. It is that the product does not yet close the learning loop:

1. **No learner memory.** Roleplay is stateless; vocabulary, flashcard, mock-session and forecast preferences live in `localStorage`; there is no target band, exam date, placement or daily plan. Graded submissions are persisted, but the wider learning context is fragmented.
2. **Feedback does not reliably become action.** Results are rich, but the learner has to decide alone what to do next. There is no automatic mistake bank, no guided "fix one thing, record again, compare" loop, and no adaptive spaced repetition driven by actual speaking errors.
3. **The free tier conflicts with the exam format.** Free graded attempts are capped at 65 seconds, while IELTS Part 2 requires about two minutes of speech. Free roleplay gets only two user turns per day, which is too short to experience a conversation.
4. **Content is thin and static.** The current bank has 112 practice questions (64 Part 1, 8 Part 2 cue cards, 40 Part 3), 21 mock questions used across four modes, and 12 roleplay scenarios. Part 2 coverage is especially shallow.
5. **The dashboard shows activity, not outcome.** Streaks and a 20-week heatmap are useful habit signals, but there is no criterion-level trend, recurring-error view, or "what improved" report. Admin currently has user ban/unban endpoints and a discounts page, but no product-analytics dashboard in the app.
6. **Trust needs to be designed in.** IELTS itself states that automated scoring is stronger on measurable features (pauses, speech rate) than on nuance, argumentation and interactive management, and recommends human oversight for low-confidence or high-stakes cases. The product must present its band as an estimate and show the evidence behind it.

**Strategic thesis:** move EnglaVox from "AI computes a band and lists errors" to **"AI remembers my errors, tells me what to fix today, lets me practise it, and shows evidence of progress toward my exam date."**

The first five directions in this programme are:

1. **Unified Learner Model & Account Sync** — durable memory and cross-device progress.
2. **One-Fix Learning Loop & Smart Mistake SRS** — feedback becomes a retry and scheduled review.
3. **Goal, Placement & "Today's 10 Minutes" Daily Plan** — the guide layer that tells each learner what to do.
4. **Vietnamese Phoneme Gym** — a pronunciation moat built on the existing GOP output.
5. **Exam Room & Access Alignment** — a full exam-faithful mock, transparent readiness reporting, and free access that lets learners complete a real Part 2 and a meaningful roleplay session.

The conversational AI coach with long-term memory, roleplay missions, teacher/center cockpit, hands-free companion, Part 3 sparring partner, peer rooms and a content flywheel are deliberately kept in the "Later" section. They become much stronger once the first five have produced reliable learner data.

---

## 2. Research method and baseline

### 2.1 Method

The analysis combines:

- A code-level inventory of the current frontend routes and capabilities, backend controllers, quota/schema behaviour, AI-worker rubric, and local persistence.
- The official IELTS Speaking format and band-descriptor framework.
- IELTS' 2026 public research notes on automated marking and conversational AI.
- Product research on current language-learning and speaking-practice platforms: British Council IELTS Ready, ELSA, Speechace, Speak, Praktika and Yoodli.
- A product-strategy lens: learner jobs-to-be-done, retention mechanics, learning efficacy, trust, and cost-to-serve.

This is desk research, not a statistically representative user study. The learner-segment hypotheses must be validated with product analytics once instrumentation exists.

### 2.2 Current capabilities

- **Graded practice:** Part 1/2/3 question bank; recording, server-side duration validation, async WhisperX + ONNX phoneme GOP, DeepSeek four-criterion grading, Vietnamese detailed feedback, corrected answer, corrected and band-up sample answers with TTS, IPA/word-level pronunciation, and a click-to-practice per-word pronunciation check with phoneme-level feedback (transient audio, not stored in S3).
- **Mock tests:** four modes (Full test, Part 1, Part 2, Part 2 + 3); 60-second preparation for Part 2; selectable US/UK examiner voice; per-question time limits; aggregate results.
- **Live roleplay:** 12 scenarios, CEFR level selection, full-viewport focus call room, local-only optional camera, live transcript, AI TTS speed control, text/voice input. Voice auto-send with the 1.5-second silence grace and restart logic is merged (PR #24). Roleplay conversations are not persisted.
- **Dashboard/history:** latest band, streak, 20-week activity heatmap, recent attempts, grouped history, best/latest attempt per question.
- **Vocabulary:** notebooks, phrase list, pronunciation/playback, simple local spaced repetition.
- **Commercial:** Google sign-in, Freemium quotas, Pro, VietQR payments, admin discounts.
- **Storage facts:** roleplay state is browser-only; vocab, flashcard review state, mock session composition and forecast preferences are in `localStorage`; graded speaking submissions and results are persisted server-side.

### 2.3 Current numerical constraints

| Area | Current state |
|---|---|
| Free graded submissions | 7 per Vietnam calendar day |
| Free recording limit | 65 seconds per submission |
| Pro recording limit | 185 seconds per submission, unlimited graded submissions |
| Roleplay free allowance | 2 user turns per day |
| Practice question bank | 112 questions: 64 Part 1, 8 Part 2 cue cards, 40 Part 3 |
| Mock question pool | 21 questions across four modes; Full test uses 10 questions |
| Roleplay scenarios | 12 |
| Vocab/flashcard/mock/forecast persistence | Browser `localStorage` |
| Roleplay conversations | Stateless; not saved |

The free-tier limits are the most serious product mismatch found. IELTS Part 2 asks the candidate to speak for about two minutes, but a free learner cannot submit more than 65 seconds. Similarly, two roleplay turns truncate a conversation before the learner experiences the useful part of it.

---

## 3. Learner needs and segments

### 3.1 Jobs-to-be-done

The majority of IELTS Speaking learners are not asking for another score. They want:

- to **speak more often** with useful feedback;
- to know **what to fix today**, without reading a wall of text;
- to **see progress** against a target band and an exam date;
- to fit practice into **10–15 minutes on a phone**;
- to feel **safe from judgment** while making mistakes;
- to have someone **remember what they got wrong last time**;
- to experience something close to the **real test** before test day.

EnglaVox currently addresses "speak at any time", "get feedback" and, partly, "understand errors". It is weaker on "what next", "show progress", "remember me" and "exam fidelity".

### 3.2 Priority hypotheses

| Segment | Why it matters | Primary needs |
|---|---|---|
| **Core: 5.0–6.5, exam in 1–3 months** | Likely largest cohort; high need for structure and confidence | Daily plan, Part 2 stamina, plain Vietnamese explanations, mobile habit, affordable plan |
| **Retakers: 6.5–7.5** | Higher intent and willingness to pay; need evidence, not reassurance | Deep diagnosis, why-not-higher-band explanation, readiness range, human verification |
| **Teachers and centres** | Distribution channel and B2B revenue; IELTS is taught in classes in Vietnam | Assignment, class weak spots, progress reports, low teacher workload, privacy controls |
| **Time-poor professionals** | Fewer minutes, higher willingness to pay | Short daily workouts, hands-free practice, reminders, targeted drills |

The exact primary segment must be confirmed from activation, retention and conversion data. The current admin lacks the analytics needed to do that.

---

## 4. Market and standards context

### 4.1 Official format and scoring limits

IELTS Speaking lasts **11–14 minutes**: Part 1 is 4–5 minutes, Part 2 includes 1 minute of preparation followed by about 2 minutes of speaking, and Part 3 is 4–5 minutes ([IELTS Speaking format](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking)). Candidates are assessed on four equally weighted criteria: Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, and Pronunciation ([IELTS Speaking band descriptors](https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-speaking-band-descriptors.pdf)).

IELTS' 2026 research note on automarking says automated markers can evaluate quantifiable features such as pauses and speech rate and perform well on constrained tasks, but have more difficulty with turn management, nuance, argumentation and implied meaning. It advocates evidence of confidence and a hybrid model with human involvement ([What automarking means for validity and integrity](https://ielts.org/news-and-insights/what-automarking-means-for-language-test-validity-and-integrity)).

The 2026 IELTS note on conversational AI notes remaining limitations: limited verbal acknowledgement, no non-verbal cues, and occasional unnatural interruptions; current conversational systems can vary and sometimes help too much, so they are not yet suitable as fair high-stakes examiners. For high-stakes contexts the note prefers more controlled dialogue systems in the short term ([Conversational AI in speaking assessment](https://ielts.org/news-and-insights/exploring-the-potential-of-conversational-ai-in-speaking-assessment)).

**Product implications:**

- Do not market an estimated AI band as an official IELTS score.
- Use controlled, consistent examiner behaviour for exam scoring; use more generative dialogue for practice and roleplay.
- Show evidence and confidence; escalate uncertain or high-value cases to humans later.
- The product is a **practice coach**, not a replacement for a certified examiner.

### 4.2 Competitive moves in 2026

- **British Council in Vietnam, September 2026:** launched AI-powered products including IELTS Ready practice tests with exam-aligned mock tests, predicted band scores, detailed AI feedback aligned with official descriptors and progress data for teachers and schools ([British Council Vietnam](https://vn.live.solas.britishcouncil.digital/en/about/press/dhte-and-british-council-partner-launch-ai-powered-products-aibc-and-ielts-ready)).
- **ELSA:** strong pronunciation feedback; promotes the record → review → re-record loop and provides class/teacher progress views in its schools offering ([ELSA](https://elsaspeak.com/en/enterprise/blog/ielts-speaking-practice-for-schools)).
- **Speechace:** offers a fully automated 10-minute simulated interview with a virtual avatar and rubric scores convertible to IELTS/CEFR ([Speechace](https://speaking-test-docs.speechace.com/speechace-speaking-test)).
- **Speak:** AI Tutor Call (October 2026) remembers previous conversations, turns recurring mistakes into practice lessons, offers help in the learner's native language, and runs hands-free 8–10 minute calls ([Speak](https://www.speak.com/blog/your-tutor-is-one-call-away-introducing-ai-tutor-call)).
- **Praktika 4.0 (February 2026):** multiple AI agents collaborate to track goals and continuously adapt a learning plan ([Praktika](https://praktika.ai/blog/praktika-4-0/)).
- **Yoodli:** AI roleplays plus objective delivery metrics such as filler words, pacing and talk time ([Yoodli](https://yoodli.ai/blog/ai-roleplays-are-the-next-big-thing-in-soft-skills-training)).

### 4.3 What this means for EnglaVox

- The "exam-aligned mock + predicted band + AI feedback + teacher data" combination is becoming table stakes in Vietnam. EnglaVox should not compete only on having a mock test.
- The defensible areas are: **self-hosted phoneme-level assessment**, **Vietnamese-first explanations**, **specific handling of Vietnamese learners' pronunciation patterns**, **longitudinal learner memory**, and **low-cost hybrid coaching**.
- Competitors are investing in memory and adaptive plans. Speak and Praktika show the direction for general English. EnglaVox can make it IELTS-specific: exam date, target band, four criteria, Part 2 stamina, Part 3 argumentation, and Vietnamese L1 phonemes.
- The school/teacher ecosystem is a distribution channel, not just a feature. It should be treated as a later B2B direction after the learner-facing foundation.
- Avoid an arms race on content volume or photorealistic 3D avatars. The richer differentiator is evidence-rich, personalised practice.

---

## 5. Current strengths and structural gaps

### 5.1 Strengths to protect

1. **Acoustic depth:** WhisperX alignment and phoneme GOP give EnglaVox more signal than a text-only LLM grader. The self-hosted pipeline is also a cost and control advantage.
2. **Vietnamese feedback:** detailed explanations in Vietnamese with English examples lower the comprehension barrier for the core market.
3. **Result richness:** corrected answer, corrected/band-up sample answers with TTS, grammar/vocabulary highlights, priority words, IPA and per-word phoneme feedback are strong raw material for a learning loop.
4. **Roleplay UX:** the focus call room, live transcript, optional local-only camera, TTS speed control and merged voice auto-send make practice feel closer to a real call.
5. **Local monetization:** Google sign-in, Freemium quotas, VietQR and Pro are already integrated for the Vietnam market.
6. **Low-cost architecture:** asynchronous worker, prompt caching and self-hosted acoustic models make high-volume practice economically plausible.

### 5.2 Gaps and risks

1. **Memory gap:** roleplay statelessness, local-only learning data, no goals or plan.
2. **Action gap:** feedback is not automatically converted into a fix, retry or scheduled review.
3. **Exam-fidelity gap:** a free learner cannot complete Part 2; the mock runner is a sequence of manual per-question steps rather than one continuous 11–14 minute exam.
4. **Content gap:** only eight Part 2 cue cards and 21 mock questions. The "Forecast" framing lacks visible provenance/recency metadata.
5. **Progress gap:** the heatmap measures activity; the learner cannot see criterion-specific trends or recurring errors over time.
6. **Trust gap:** the interface does not consistently frame the band as an estimate, explain its confidence, or provide a human escalation path. Official IELTS sources highlight exactly these limitations.
7. **Trust/data gap:** users cannot easily see or delete stored recordings and transcripts; local data can disappear silently.
8. **Measurement gap:** admin has no product-analytics dashboard for activation, retention, funnel, feature usage, AI cost or outcome improvement.
9. **Mobile/reliability gap:** the roleplay microphone still depends on Web Speech API, which varies by browser/device; the network/server fallback is limited.
10. **Quota design gap:** free limits protect cost but also block the moments that demonstrate product value (a complete Part 2 and a real conversation).

---

## 6. Upgrade map for existing features

| Area | Current state (as of this review) | Bottleneck | Recommended upgrade | Priority |
|---|---|---|---|---|
| **Learner memory & sync** | Roleplay stateless; vocab/flashcards/mock/forecast in `localStorage`; no goals | Data loss on device change/cache clear; personalization impossible; teachers cannot see progress | P0: server-side learner profile and sync for vocab/SRS, mock sessions, roleplay history, goals; import legacy local data; voice-data controls | P0 |
| **Feedback → practice** | Rich result feedback; corrected answer; IPA; users must save words manually; simple 1/3/7-day SRS | Learners read feedback but do not act on it; no before/after comparison | P0: one-fix recommendation, retry-and-compare loop, automatic mistake bank, FSRS-style scheduling | P0 |
| **Goal & guidance** | No placement, target band, exam date, study minutes or daily plan | Users do not know what to do today; hard to build a habit | P0/P1: short placement, goals, exam countdown, daily 10-minute plan, weekly review | P0/P1 |
| **Question bank & freshness** | 112 practice questions (8 Part 2), 21 mock questions, 12 roleplay scenarios; static | Fast repetition; Part 2/3 under-covered; forecast claims are hard to substantiate | P1: taxonomy by topic/function/level/target band; expand reviewed Part 2 and Part 3 content; visible update metadata; AI-drafted + human-reviewed content | P1 |
| **Pronunciation & acoustic insight** | GOP, IPA and priority words exist; a per-word `pronunciation-check` modal already shows phoneme scores (transient audio); WPM/pause data feeds the LLM prompt but has no dedicated UI dashboard | Per-word check is a strong start, but there is no longitudinal phoneme profile, structured drill sequence, connected-speech practice, Vietnamese sound library or visible pace/pause trend | P1: extend the existing check into a Pronunciation Gym; add Vietnamese sound profile, minimal pairs, connected speech, shadowing, before/after recordings and visible pace/pause metrics | P1 |
| **Mock/exam experience** | 4 modes, Part 2 prep timer, US/UK voice, per-question limits; manual transitions; free 65s cap | Not one continuous 11–14 minute exam; free Part 2 truncated; limited forms; no note pad or readiness range | P0/P1: Exam Room, rule-based examiner, note pad, auto transitions, confidence-based readiness report, fair access rules | P0/P1 |
| **Roleplay** | 12 scenarios, CEFR levels, focus room, live transcript, camera local-only, TTS speed, voice auto-send merged (PR #24); no history/feedback | No memory, no mission outcome, no link to IELTS criteria; only 2 free turns/day; Web Speech API dependency | P1: persist sessions, post-session summary, mission objectives, learner memory, more voices, recorded-audio fallback | P1 |
| **Dashboard/history** | Streak, latest band, 20-week activity heatmap, grouped attempts | Measures activity rather than progress; no criterion trend or recurring-error view | P1: criterion trends, weakest area, next-best-action, weekly report; separate "days practised" from "score progress" | P1 |
| **Vocab & flashcards** | Notebooks, phrases, playback/pronunciation, simple SRS; local-only | Manual entry; no context from graded attempts; no cloud sync or reminders | P1: automatic mistake deck, context sentences and learner audio, FSRS, reminders, export | P1 |
| **Quota & free value** | Free 7 graded/day at 65s; Pro 185s; roleplay 2 turns/day | Free cannot complete Part 2 or a real conversation | P0 business decision: free full Part 2 once/day; roleplay allowance as a meaningful session; Pro around exam room, coaching and depth; student/class plans | P0 (owner approval) |
| **Admin, trust & operations** | Admin has user ban/unban endpoints and a discounts page; no product analytics; AI limitations not consistently stated | Cannot measure retention/activation/AI cost/score improvement; trust risk | P1/P2: event taxonomy and product dashboard; "estimated, not official" messaging; confidence; human escalation; privacy/retention controls | P1/P2 |

---

## 7. Modern feature opportunities

The table below ranks opportunities by **differentiation and fit with EnglaVox's existing assets**, not by novelty alone.

| Proposal | Market reference | Why it fits EnglaVox | Priority |
|---|---|---|---|
| **AI Coach with memory + "Today's 10 minutes"** | [Speak AI Tutor Call](https://www.speak.com/blog/your-tutor-is-one-call-away-introducing-ai-tutor-call), [Praktika 4.0](https://praktika.ai/blog/praktika-4-0/) | Coach uses target band, exam date, weakest criteria, recurring phonemes and mock history; explains in Vietnamese; produces a concrete daily plan rather than open-ended chat | P1 — flagship, after learner model |
| **Examiner realism / Exam Room** | [Speechace](https://speaking-test-docs.speechace.com/speechace-speaking-test), [IELTS conversational AI](https://ielts.org/news-and-insights/exploring-the-potential-of-conversational-ai-in-speaking-assessment) | Use controlled rule-based behaviour for scoring consistency and more natural dialogue for practice; add backchannels, fair follow-ups, Part 2 note pad and time pressure | P1 |
| **Vietnamese Phoneme Gym** | ELSA's pronunciation focus; EnglaVox's own GOP and existing per-word phoneme modal | Turn existing phoneme data into an L1-aware skill map and drill sequence: Vietnamese-specific target sounds, minimal pairs, connected speech, stress and intonation, before/after recordings | P1 — technical moat |
| **Band-lift Studio** | ELSA's record → review → re-record loop; existing corrected and band-up sample answers | Extend the existing sample-answer tabs with guided shadowing, one-fix re-recording and a before/after comparison | P1 |
| **Automatic mistake SRS** | Speak converts recurring mistakes into lessons; Anki/FSRS | Automatically create cards from priority words, grammar corrections and phoneme errors; schedule by actual difficulty | P1 |
| **Part 3 Sparring Partner** | Conversational-AI studies; IELTS Part 3 format | Focused argument training: "why?", compare, speculate, counter-example; coach idea development rather than just grammar | P2 |
| **Teacher/Centre cockpit + human escalation** | [British Council Vietnam](https://vn.live.solas.britishcouncil.digital/en/about/press/dhte-and-british-council-partner-launch-ai-powered-products-aibc-and-ielts-ready), [ELSA](https://elsaspeak.com/en/enterprise/blog/ielts-speaking-practice-for-schools) | AI pre-grades, flags uncertain/high-value attempts for teachers; class weak-spot reports; hybrid human model addresses AI assessment limits | P1/P2 — B2B |
| **Hands-free companion + habit loop** | [Speak AI Tutor Call](https://www.speak.com/blog/your-tutor-is-one-call-away-introducing-ai-tutor-call) | 5–10 minute phone-like sessions, reminders, exam countdown, micro-sessions; later PWA/native and push | P2 |
| **Content flywheel** | Large incumbents update content continuously | AI drafts new questions and scenarios; humans approve; topic/function/level metadata; monthly quality review | P2 |

### 7.1 Flagship: AI Coach with memory

Do not build a generic open-ended ChatGPT clone. Build a coach with a fixed, explainable context:

- Target band and exam date.
- Latest four-criterion scores and weakest criterion.
- Recurring phoneme, vocabulary and grammar errors.
- Available minutes per day.
- Mock and roleplay history.

Each day it proposes a short plan, e.g. "2-minute Part 2 answer + 5 minutes on /ð/ + retry the grammar pattern you missed yesterday." After the session, it updates the plan. This is the bridge between a personal tutor and a guided IELTS syllabus.

Memory is the product. Without the learner model and an error history, this feature would be generic advice and should not be built first.

### 7.2 Examiner realism and Exam Room

The official IELTS research implies a useful split:

- **Exam mode:** controlled, deterministic question sequencing and scoring; consistent timing; minimal randomness; strong fairness. Use more rule-based dialogue for scoring-critical interactions.
- **Practice/roleplay mode:** more generative follow-ups and roleplay missions, labelled clearly as practice.
- **Realism layer:** verbal acknowledgements, natural pauses/backchannels, fair and rare interruptions, part transitions, examiner presence. Avatar polish or 3D is much less important than conversational behaviour.

Do not market an AI mock as an official score. Use "exam-aligned practice" and "estimated readiness".

### 7.3 Vietnamese Phoneme Gym

This is the strongest technical moat. The worker already produces phoneme-level information. Convert it into:

- a per-learner **sound profile**: top mispronounced phonemes, frequency, trend;
- **Vietnamese-specific drills**: /θ/–/s/, /ð/–/z/, /ʃ/–/s/, /ɪ/–/iː/, final consonants, -ed/-s endings, consonant clusters;
- **connected speech and prosody**: linking, sentence stress, intonation;
- **listen → speak → phoneme feedback → retry** sessions;
- **shadowing** with model audio and before/after comparison;
- an "sound of the week" scheduled through the daily plan.

This direction should build on the existing transient per-word pronunciation-check path and extend it to structured short-sentence drills and longitudinal aggregation (reusing GOP without the LLM rubric). Content must be reviewed by a teacher/linguist. It is more defensible than adding more generic lessons.

### 7.4 Band-lift Studio

After a graded answer:

- show one priority fix with evidence;
- show a corrected and a target-band version of the same answer;
- play model audio and shadow it;
- record again with exactly one fix;
- compare overall and criterion scores, plus the specific fix;
- save the attempt pair in history.

This is the "deliberate practice" loop. It uses existing corrected-answer and TTS assets and gives the learner visible progress.

### 7.5 Teacher/Centre cockpit and human-in-the-loop

The Vietnam market includes IELTS as a school subject and many private centres. British Council and ELSA are already moving toward AI feedback plus teacher progress data. EnglaVox can compete with:

- teacher assignments by question/topic/target band;
- AI pre-grading with flagged attempts;
- teacher audio/text comments;
- class-level weak phoneme, grammar and criterion reports;
- privacy controls and parent/school reporting.

This is a B2B direction and should be piloted after the learner-facing foundation.

### 7.6 Other later bets

- **Part 3 Sparring Partner:** short, focused argumentation sessions with follow-up challenges.
- **Hands-free mobile companion:** 5–10 minute voice sessions, reminders, exam countdown, PWA/native push.
- **Peer speaking rooms:** topic-based practice with AI moderation and summaries; high engagement upside but high moderation and critical-mass risk.
- **Content flywheel:** AI-assisted drafting with human review and provenance; no unsupported "forecast" claims.
- **On-device pronunciation pre-check:** later privacy/latency option; not in the first five.
- **Other exams/L1s:** later expansion; first win the Vietnamese IELTS segment.

---

## 8. Positioning and moat

**Recommended positioning:**

> **EnglaVox — AI IELTS Speaking Coach, Vietnamese-first, evidence-based.**

Not "AI official examiner". Not "guaranteed band". Not "the largest question bank".

**Moat pillars:**

1. Self-hosted acoustic/phoneme pipeline with low marginal cost.
2. Vietnamese learner-specific pronunciation and explanation layer.
3. A longitudinal learner model and error history that competitors cannot copy without the same learner relationship.
4. A focused learning loop (fix one thing, retry, compare, retain).
5. Local payments and a hybrid human/AI path for trust.

**What not to do:**

- Generic ChatGPT wrapper with no rubric, memory or action.
- Expensive 3D/VR avatars before conversational behaviour is good.
- Claiming official band scores or guaranteed exam predictions.
- Adding more modes or static content before fixing memory and the learning loop.
- Quantity-based leaderboards that reward number of recordings rather than completed learning loops.
- A full open-ended AI coach before a reliable learner model exists.

---

## 9. First five directions

The five are ordered by dependency and value. Full stories and acceptance criteria are in [IELTS_COACH_BACKLOG_2027.md](./IELTS_COACH_BACKLOG_2027.md).

| ID | Direction | Outcome | Depends on | Why now |
|---|---|---|---|---|
| **H1** | Unified Learner Model & Account Sync | One server-side learner profile and durable history for attempts, mistakes, SRS, mock sessions, roleplay sessions and goals | — | Every later direction depends on it; fixes the roleplay-history gap and localStorage data loss |
| **H2** | One-Fix Learning Loop & Smart Mistake SRS | Each graded answer leads to one fix, a retry comparison, and scheduled review | H1 | Converts existing feedback into learning behaviour and measurable improvement |
| **H3** | Goal, Placement & "Today's 10 Minutes" Daily Plan | Learners set a goal, get a baseline and receive a daily plan | H1, H2 | Gives the majority of learners direction and a reason to return |
| **H4** | Vietnamese Phoneme Gym | Personal sound profile and targeted pronunciation drills from real phoneme errors | H1, H2; H3 for scheduling | Uses the strongest existing technical asset to create a defensible differentiator |
| **H5** | Exam Room & Access Alignment | Full exam-faithful mock, transparent readiness report, and free access that permits a real Part 2 and meaningful roleplay | H1, H2, H3; H5.1 can be a separate quick win after owner approval | Closes the gap between practice and test day; fixes the most damaging free-tier mismatch |

### 9.1 Order rationale

- **H1 first** because memory is the precondition for all personalization and trust.
- **H2 second** because it turns the existing grading asset into an observable learning loop.
- **H3 third** because a plan without error history is generic; it depends on H1/H2.
- **H4 fourth** because a pronunciation gym is most useful when the learner has a goal and the plan can include daily sound drills.
- **H5 fifth** because a full exam is the highest-fidelity expression of the learning model; its access-policy slice is the only piece that can be pulled forward independently.

### 9.2 Quick win that should not wait

The free-access changes in **H5.1** (full Part 2 allowance once per day; a roleplay allowance that supports a meaningful short session) are small compared with the rest of H5 and directly affect perceived value. They are also business/quota changes, so they need owner approval and careful telemetry. The backlog recommends pulling H5.1 into a separately gated quick-win slice, only after owner approval, before or alongside H1 while the rest of H5 remains last.

---

## 10. Deferred directions

These are preserved for the next waves after H1–H5:

1. **AI Coach with long-term memory and conversational planning** — needs reliable learner data to avoid generic advice.
2. **Roleplay Missions & outcome-based scenarios** — add task success, mission objectives and post-call coaching; build on roleplay-history persistence.
3. **Teacher/Centre cockpit + human escalation/marketplace** — B2B distribution and trust layer; needs attempts/mistakes/readiness data.
4. **Hands-free mobile companion + push/PWA** — depends on the daily plan and content.
5. **Part 3 Sparring Partner** — focused argumentation practice; can be prototyped after the examiner engine.
6. **Peer speaking rooms/community** — engagement and human interaction; moderation and critical mass are the constraints.
7. **Content flywheel** — AI-drafted, human-reviewed question and scenario pipeline with provenance.
8. **On-device pronunciation pre-check, other L1s and other exams** — later expansion.

---

## 11. Product metrics

### 11.1 North Star

**Completed learning loops per weekly active learner.**

A completed loop is: record → receive feedback → select one fix → practise/retry → compare or schedule review.

This is better than "number of recordings" because it measures learning behaviour rather than volume.

### 11.2 Supporting metrics

- **Activation:** placement completion rate; time to first feedback; time to first completed loop.
- **Learning:** retry improvement; criterion improvement over 4 weeks; phoneme-error reduction; share of loops completed.
- **Retention:** D7/D30; weekly loops per active learner; plan completion rate; roleplay/mock completion.
- **Trust:** share of scores shown with confidence; human-escalation rate; score-disagreement reports.
- **Business:** free-to-Pro conversion after a completed loop; mock/exam usage; AI cost per completed loop; B2B pilot retention.
- **Quality:** p95 latency; failure/refund rate; console errors; accessibility findings.

---

## 12. Risks and guardrails

| Risk | Guardrail |
|---|---|
| AI band perceived as official | Clear "estimated practice" language; rubric evidence; confidence labels; no official-score claims |
| Over-reliance on AI for coherence/ideas | Human-review path for low-confidence/high-value cases; teacher cockpit later |
| Privacy and audio retention | Consent/copy, retention policy, view/delete/export controls, least-privilege access |
| Data migration from localStorage | One-time import, backup/export, feature flag, rollback, tests |
| Cost of longer free audio / full exams | Configurable entitlements, quotas, usage telemetry, owner approval |
| Content quality / forecast trust | Human review, provenance, update dates; call the bank "high-frequency topics" not guaranteed predictions |
| Scope creep | Five directions only; "Later" gate; owner-gated slices |
| Phoneme scoring false negatives | Validate with teacher/linguist; show uncertainty; do not over-penalize isolated-word drills |
| Weak learner adoption of plans | Keep daily plan small (10 minutes), explainable, skippable; measure, do not shame |

---

## 13. Sources

1. IELTS — [Speaking test format](https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking)
2. IELTS — [Speaking band descriptors](https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-speaking-band-descriptors.pdf)
3. IELTS — [What automarking means for language test validity and integrity](https://ielts.org/news-and-insights/what-automarking-means-for-language-test-validity-and-integrity) (13 May 2026)
4. IELTS — [Exploring the potential of conversational AI in speaking assessment](https://ielts.org/news-and-insights/exploring-the-potential-of-conversational-ai-in-speaking-assessment) (15 April 2026)
5. British Council Vietnam — [IELTS Ready practice tests and AI-powered ecosystem](https://vn.live.solas.britishcouncil.digital/en/about/press/dhte-and-british-council-partner-launch-ai-powered-products-aibc-and-ielts-ready) (4 September 2026)
6. ELSA — [IELTS Speaking Practice for Schools](https://elsaspeak.com/en/enterprise/blog/ielts-speaking-practice-for-schools)
7. Speechace — [Speechace Speaking Test documentation](https://speaking-test-docs.speechace.com/speechace-speaking-test)
8. Speak — [Introducing AI Tutor Call](https://www.speak.com/blog/your-tutor-is-one-call-away-introducing-ai-tutor-call) (20 October 2026)
9. Praktika — [Praktika 4.0](https://praktika.ai/blog/praktika-4-0/) (19 February 2026)
10. Yoodli — [AI roleplays and communication feedback](https://yoodli.ai/blog/ai-roleplays-are-the-next-big-thing-in-soft-skills-training)
