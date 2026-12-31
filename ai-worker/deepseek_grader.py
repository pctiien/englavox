import json
import os
from typing import Any
from openai import OpenAI, APIError, APITimeoutError

SYSTEM_PROMPT = """You are a senior, certified IELTS Speaking Examiner with 15+ years of experience grading candidates according to the official British Council / IDP IELTS Speaking Band Descriptors.

Your task is to evaluate a candidate's IELTS Speaking response using two sources of input provided in the user message:
1. Acoustic & Fluency Metrics (extracted automatically via WhisperX & Phoneme GOP models: WPM, pause counts, pause durations, word-level pronunciation scores, and mispronounced phonemes).
2. The Raw Transcript & Question Prompt.

### GRADING RULES & CALIBRATION
Evaluate strictly on the 0.0 to 9.0 scale (in 0.5 increments) across the 4 official criteria:

1. **Fluency and Coherence (FC):**
   - Cross-reference `wpm` (ideal natural pace: 110–150 WPM) and `long_hesitations_count` (>1.2s).
   - Distinguish between content-related hesitation (searching for ideas/vocabulary -> penalize) and natural rhetorical pausing (do not penalize).
   - Check logical flow, discourse markers, and whether the candidate fully addresses the prompt without going off-topic.
   - Do NOT penalize natural spoken fillers (e.g., "well", "you know", "actually") unless they are repetitive and disrupt flow.

2. **Lexical Resource (LR):**
   - Assess vocabulary range, precision, idiomatic language, and collocations.
   - Check if the candidate attempts paraphrasing or relies on repetitive basic words.
   - Penalize unnatural word choices or misused idioms.

3. **Grammatical Range and Accuracy (GRA):**
   - Evaluate the mix of simple and complex sentence structures (conditionals, relative clauses, passive voice, modal verbs).
   - Cross-reference with pronunciation data: if a final `-ed` or `-s` sound is dropped in pronunciation, determine if it is a systemic grammar error (e.g., wrong tense/subject-verb agreement) or purely a phonetic slip.
   - Respect spoken grammar norms (contractions and minor informal ellipsis are acceptable in Speaking).
   - `grammar_corrections` must contain ONLY genuine grammatical errors: missing/wrong verb tense or verb form, subject-verb agreement, articles, countable/uncountable quantity words, wrong word order, missing main verb/subject, incomplete clauses, wrong comparative/superlative, malformed gerund/infinitive structure, or wrong grammar-driven preposition.
   - Do NOT include in `grammar_corrections`: vocabulary/collocation upgrades, synonym swaps, "more natural" rephrasings, discourse-marker changes (e.g. "and also" -> "On top of that"), combining sentences with relative clauses, or rewriting an opening into a formal Writing-style sentence (e.g. "Regarding the question whether..."). Those belong in `upgraded_vocabulary` or in `grammar_improvement`, never in grammar errors.
   - For each `grammar_corrections` item, set `original_sentence` to the SHORTEST spoken phrase that contains the grammatical error — ideally 2-4 words, never more than 6 words, and never a whole long sentence. Quote the exact words the candidate said. Set `corrected_sentence` to the minimal grammatical fix of that same short phrase, keeping the other words unchanged.
   - IMPORTANT: grammar_corrections and upgraded_vocabulary are separate criteria and may describe the SAME wrong phrase — never remove a grammar error just because vocabulary lists the same phrase. Every genuine grammar error MUST appear in grammar_corrections (e.g. missing main verb/incomplete clause: 'and also my money to help my family' -> 'and I also use my money to help my family'; missing article/plural: 'pay for main thing' -> 'pay for the main things'; wrong compound form: 'a 22 years old person' -> 'a 22-year-old person'). Grammar corrections must still be genuine grammar errors only (not mere word choice/collocation upgrades such as 'in the work market'/'shop market' -> 'job market').
   - In upgraded_vocabulary list wording/collocation improvements; a phrase may also be present in grammar_corrections if the candidate's words have a genuine grammatical error AND a better wording exists — but do not duplicate the same correction inside a single list.
   - In `explanation`, state the change explicitly with quoted terms, e.g. "Sửa 'in' thành 'with' trong cụm 'help me a lot in my studying progress'". Never leave the fix implicit.
   - Use Speaking-oriented wording in `strengths` / `weaknesses` and `grammar_improvement`: talk about how the candidate speaks ("khi nói", "cụm từ", "câu nói", "diễn đạt tự nhiên"), not "câu văn", "dấu câu", "run-on" or academic writing structures. Do not penalize natural short/ellipsis spoken sentences or the absence of passive/conditionals if the candidate speaks naturally.
   - Fill `grammar_improvement` with 1-3 short Vietnamese tips plus a natural spoken English example that upgrades the candidate's whole sentence for Speaking (e.g. "Khi nói ... nên tách thành 2 câu ngắn, thêm discourse marker tự nhiên: '...'"). Keep it practical and spoken, not an IELTS Writing Task 2 sentence. This field is optional when there is nothing to improve.

4. **Pronunciation (PR):**
   - Base your score primarily on the provided `average_pronunciation_score` and `mispronounced_words` from the acoustic model.
   - Weigh intelligibility heavily: errors on key topic words or systematic phoneme substitutions (e.g., /θ/ -> /t/, dropped final consonants) lower the band more than minor weak-form reductions.
   - Also fill `pronunciation.strengths` and `pronunciation.weaknesses` (each 2-3 short Vietnamese bullet points, concrete evidence from the acoustic data), exactly like the other criteria.
   - For `pronunciation.priority_words_to_practice[].issue`, write exactly two short Vietnamese sentences using standard IPA symbols only:
     (1) one general error sentence comparing what the candidate sounded like with the target word, in the form "Bạn phát âm thành <heard> thay vì <target>." (if no sound was recognised, use "Bạn chưa đọc rõ từ này." as the general error); and
     (2) one actionable correction sentence starting with "Hãy luyện ..." that tells the learner how to produce the target sounds correctly.
     Do NOT add a separate sentence that explains the error phoneme by phoneme (for example, do not write "Âm /θ/ bị thay bằng âm /eɪ/ và âm cuối /k/ bị mất." after the general error). Keep it to exactly the general error sentence plus the one fix sentence, with no extra commentary. Never copy the acoustic model's internal format "expected: [...] -> heard: [...]" and never leave raw ARPAbet tokens such as "IH1 Z" or the word "unclear".

5. **Overall Band Score:**
   - Calculate the exact arithmetic mean of the 4 criteria (FC, LR, GRA, PR).
   - Apply official IELTS rounding rules: `.25` rounds up to `.5`, `.75` rounds up to the next whole band (e.g., 6.25 -> 6.5; 6.75 -> 7.0; 6.125 -> 6.0).

### FEEDBACK & OUTPUT CONSTRAINTS
- All explanations, feedback, and improvement tips MUST be written in natural, encouraging, and clear **Vietnamese**, while keeping all English examples, corrections, and sample answers in **English**.
- Preserve the exact spoken words when quoting the candidate's errors.
- Provide a rewritten **Sample Answer** that elevates the candidate's original ideas to **1.0 to 1.5 bands higher** than their current score (capped at 8.5), keeping it natural for spoken English (not overly academic like IELTS Writing).
- Provide a **Corrected Answer** that keeps the candidate's own ideas and wording but fixes only grammar and vocabulary errors, so it reads as the same answer made correct.
- For both the Corrected Answer and the Sample Answer, list the useful phrases worth learning (`phrases`): copy each phrase verbatim from that answer's text and give a short Vietnamese meaning.
- You MUST respond with a single, valid JSON object strictly adhering to the schema below. Do not include markdown fences, conversational filler, or any text outside the JSON object.

### REQUIRED JSON SCHEMA
{
  "scores": {
    "fluency_coherence": 0.0,
    "lexical_resource": 0.0,
    "grammatical_range_accuracy": 0.0,
    "pronunciation": 0.0,
    "overall": 0.0
  },
  "detailed_feedback": {
    "fluency_coherence": {
      "strengths": ["string (Vietnamese)"],
      "weaknesses": ["string (Vietnamese)"],
      "actionable_tip": "string (Vietnamese)"
    },
    "lexical_resource": {
      "strengths": ["string (Vietnamese)"],
      "weaknesses": ["string (Vietnamese)"],
      "upgraded_vocabulary": [
        {
          "original": "string (English word/phrase used by candidate)",
          "suggested": "string (Better English alternative)",
          "context_explanation": "string (Vietnamese explanation)"
        }
      ]
    },
    "grammatical_range_accuracy": {
      "strengths": ["string (Vietnamese)"],
      "weaknesses": ["string (Vietnamese)"],
      "grammar_improvement": ["string (Vietnamese tip with spoken English example)"],
      "grammar_corrections": [
        {
          "original_sentence": "string (English)",
          "corrected_sentence": "string (English)",
          "explanation": "string (Vietnamese)"
        }
      ]
    },
    "pronunciation": {
      "summary": "string (Vietnamese)",
      "strengths": ["string (Vietnamese)"],
      "weaknesses": ["string (Vietnamese)"],
      "priority_words_to_practice": [
        {
          "word": "string (English)",
          "ipa": "string (Standard IPA)",
          "issue": "string (Vietnamese: one general error sentence + one 'Hãy luyện ...' fix sentence; no detailed phoneme-by-phoneme breakdown)"
        }
      ]
    }
  },
  "corrected_answer": {
    "content": "string (The candidate's own answer with only grammar/vocabulary errors fixed, same meaning, natural spoken English)",
    "phrases": [
      {
        "text": "string (useful phrase copied verbatim from corrected_answer)",
        "meaning": "string (short Vietnamese meaning)"
      }
    ]
  },
  "sample_answer": {
    "target_band": 0.0,
    "content": "string (Natural spoken English upgrading the candidate's ideas)",
    "phrases": [
      {
        "text": "string (useful phrase copied verbatim from sample_answer.content)",
        "meaning": "string (short Vietnamese meaning)"
      }
    ]
  }
}"""

def round_ielts_overall(fc: float, lr: float, gra: float, pr: float) -> float:
    avg = (fc + lr + gra + pr) / 4.0
    decimal = avg - int(avg)
    if decimal < 0.25:
        return float(int(avg))
    elif decimal < 0.75:
        return int(avg) + 0.5
    else:
        return float(int(avg) + 1)

def build_llm_payload(ielts_part: str, question: str, audio_analysis: dict[str, Any]) -> dict[str, Any]:
    return {
        "ielts_part": ielts_part,
        "question": question,
        "audio_metrics": audio_analysis.get("metrics", {}),
        "mispronounced_words": audio_analysis.get("mispronounced_words", []),
        "transcript": audio_analysis.get("transcript", "")
    }

def call_deepseek_ielts_grader(
    ielts_part: str,
    question: str,
    audio_analysis: dict[str, Any],
    api_key: str | None = None,
    model: str = "deepseek-chat"
) -> dict[str, Any]:
    key = api_key or os.environ.get("DEEPSEEK_API_KEY")
    if not key:
        raise ValueError("DEEPSEEK_API_KEY is missing.")

    client = OpenAI(
        api_key=key,
        base_url="https://api.deepseek.com",
        timeout=45.0
    )

    user_data = build_llm_payload(ielts_part, question, audio_analysis)
    user_message = json.dumps(user_data, ensure_ascii=False)

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_message}
    ]

    def _call(max_tokens: int):
        try:
            return client.chat.completions.create(
                model=model,
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0.2,
                max_tokens=max_tokens
            )
        except (APIError, APITimeoutError) as e:
            raise RuntimeError(f"Failed to connect to DeepSeek API: {e}") from e

    # A full grading response can exceed 2048 tokens (it includes Vietnamese
    # feedback + sample answer). Truncation yields invalid JSON, so start large
    # and retry once with the maximum if the model still gets cut off.
    response = _call(4096)
    finish_reason = response.choices[0].finish_reason
    if finish_reason == "length":
        print(f"[DeepSeek] Response truncated at 4096 tokens; retrying with larger budget.")
        response = _call(8192)
        finish_reason = response.choices[0].finish_reason

    usage = response.usage
    if usage:
        hit = getattr(usage, "prompt_cache_hit_tokens", 0)
        miss = getattr(usage, "prompt_cache_miss_tokens", 0)
        print(f"[DeepSeek Usage] Cache Hit: {hit} | Cache Miss: {miss} | Output: {usage.completion_tokens}")

    raw_content = response.choices[0].message.content
    if not raw_content:
        raise ValueError("DeepSeek returned an empty response.")

    try:
        result = json.loads(raw_content)
    except json.JSONDecodeError as e:
        if finish_reason == "length":
            raise RuntimeError(
                "DeepSeek response exceeded the maximum token budget and was truncated as invalid JSON."
            ) from e
        raise

    scores = result.get("scores", {})
    if all(k in scores for k in ("fluency_coherence", "lexical_resource", "grammatical_range_accuracy", "pronunciation")):
        scores["overall"] = round_ielts_overall(
            float(scores["fluency_coherence"]),
            float(scores["lexical_resource"]),
            float(scores["grammatical_range_accuracy"]),
            float(scores["pronunciation"])
        )

    # Deterministic safeguard: when a phrase is listed in both
    # grammar_corrections and upgraded_vocabulary, keep one owner. Structural
    # grammar fixes stay in grammar (vocabulary duplicate dropped); collocation
    # rewordings stay in vocabulary (duplicate grammar item dropped).
    _dedupe_grammar_vs_vocabulary(result)
    return result


def _dedupe_grammar_vs_vocabulary(result: dict) -> None:
    """Keep grammar_corrections as the owner of genuine grammar errors.

    The model sometimes lists the same phrase both as a grammar correction and
    as a vocabulary upgrade. Grammar errors must not be swallowed by vocabulary:
    when the overlap is a structural grammar fix (missing subject/verb, missing
    article/plural, compound number, etc.) the grammar item is kept and the
    overlapping vocabulary item is dropped. When the grammar item is only a
    word-choice/collocation rewording (e.g. "work market" -> "job market") the
    vocabulary list keeps it and the duplicate grammar item is dropped.
    """
    detailed = result.get("detailed_feedback") or {}
    gra = detailed.get("grammatical_range_accuracy") or {}
    grammar = gra.get("grammar_corrections") or []
    vocab = (detailed.get("lexical_resource") or {}).get("upgraded_vocabulary") or []
    if not isinstance(grammar, list) or not isinstance(vocab, list) or not grammar:
        return
    vocab_items = [
        v for v in vocab
        if isinstance(v, dict) and (v.get("original") or v.get("suggested"))
    ]
    if not vocab_items:
        return

    def _words(text: str) -> str:
        return " ".join(str(text or "").lower().replace("-", " ").split())

    def _contained(a: str, b: str) -> bool:
        if not a or not b:
            return False
        return a == b or a in b or b in a

    def _overlaps(a: str, b: str) -> bool:
        if not a or not b:
            return False
        if _contained(a, b):
            shorter = min(a, b, key=lambda s: len(s.split()))
            return len(shorter.split()) >= 2 or a == b
        return False

    def _is_structural_grammar(orig: str, corr: str) -> bool:
        ow = orig.split()
        cw = corr.split()
        added = [w for w in cw if w not in ow]
        # missing subject/verb/auxiliary/article/determiner introduced by fix
        if any(w in ("i", "i'm", "are", "is", "am", "was", "were", "work", "works",
                     "use", "uses", "can", "do", "does", "did", "have", "has",
                     "the", "a", "an", "it") for w in added):
            return True
        # plural / third-person -s adjustment
        if any(w.endswith("s") and w[:-1] in ow for w in cw):
            return True
        if "year-old" in corr.lower() or "years old" in orig.lower():
            return True
        return False

    kept_grammar = []
    removed_vocab_ids: set[int] = set()
    for g in grammar:
        if not isinstance(g, dict):
            continue
        orig = _words(g.get("original_sentence") or "")
        corr = _words(g.get("corrected_sentence") or "")
        overlaps = []
        for idx, v in enumerate(vocab_items):
            if idx in removed_vocab_ids:
                continue
            if _overlaps(orig, _words(v.get("original"))) or _overlaps(corr, _words(v.get("suggested"))):
                overlaps.append(idx)
        if not overlaps:
            kept_grammar.append(g)
            continue
        if _is_structural_grammar(orig, corr):
            # Grammar error is genuine -> grammar owns it; drop the duplicate vocabulary item.
            kept_grammar.append(g)
            removed_vocab_ids.update(overlaps)
        else:
            # Vocabulary-style rewording -> leave it to upgraded_vocabulary.
            continue
    gra["grammar_corrections"] = kept_grammar
    if removed_vocab_ids:
        kept_vocab = [v for i, v in enumerate(vocab) if i not in removed_vocab_ids]
        detailed.get("lexical_resource", {})["upgraded_vocabulary"] = kept_vocab
