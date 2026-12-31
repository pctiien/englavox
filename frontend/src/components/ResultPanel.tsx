"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type {
  CriterionFeedback,
  GradingResult,
  MispronouncedWord,
  SubmissionResult,
  UsefulPhrase,
} from "@/lib/types";
import { ListIcon, MicIcon, PauseIcon, PlayIcon } from "./Icons";
import { PronunciationModal } from "./PronunciationModal";
import { SavePhrasePopover } from "./SavePhrasePopover";
import { EnglaVoxMascot, type EnglaVoxMascotState } from "./EnglaVoxMascot";
import { loadVocabWithMigration, saveEntries, loadEntries, saveNotebooks, loadNotebooks, type VocabEntry, type VocabNotebook } from "@/lib/vocab";
import { getSubmissionAudio } from "@/lib/api";

type CriterionKey = "fluency_coherence" | "lexical_resource" | "grammatical_range_accuracy" | "pronunciation";
type PanelTab = "feedback" | "fixes";
type SampleTab = "corrected" | "upgraded";

const CRITERIA: { key: CriterionKey; label: string; short: string }[] = [
  { key: "fluency_coherence", label: "Trôi chảy & Mạch lạc", short: "Trôi chảy" },
  { key: "lexical_resource", label: "Từ vựng", short: "Từ vựng" },
  { key: "grammatical_range_accuracy", label: "Ngữ pháp", short: "Ngữ pháp" },
  { key: "pronunciation", label: "Phát âm", short: "Phát âm" },
];


function normalizeWord(w: string) {
  return w.toLowerCase().replace(/[^a-z']/g, "");
}

function findIpa(
  word: string,
  priority: { word: string; ipa: string; issue: string }[] | undefined
): { ipa: string; issue: string } | null {
  if (!priority) return null;
  const key = normalizeWord(word);
  const hit = priority.find((p) => normalizeWord(p.word) === key);
  return hit
    ? {
        ipa: hit.ipa,
        issue: simplifyPronunciationIssue(humanizeRawPhonemeDiff(hit.issue) ?? hit.issue) ?? hit.issue,
      }
    : null;
}

/** Pronunciation fix id; includes the clicked occurrence offset when known. */
function pronFixId(idx: number, at?: number | null) {
  return at === null || at === undefined ? `p${idx}` : `p${idx}@${at}`;
}

/** True when a fix id refers to pronunciation priority word `idx`. */
function isPronFixOf(id: string, idx: number) {
  return id === `p${idx}` || id.startsWith(`p${idx}@`);
}

function wordClass(score: number) {
  if (score >= 75) return "underline decoration-brand decoration-2 underline-offset-2";
  if (score >= 50) return "underline decoration-amber-deep decoration-2 underline-offset-2";
  return "underline decoration-danger decoration-2 underline-offset-2";
}

/** Convert ARPAbet phones (with stress digits) into a readable IPA string. */
const ARPABET_TO_IPA: Record<string, string> = {
  AA: "ɑ", AE: "æ", AH: "ʌ", AO: "ɔ", AW: "aʊ", AY: "aɪ",
  B: "b", CH: "tʃ", D: "d", DH: "ð", EH: "e", ER: "ɜr",
  EY: "eɪ", F: "f", G: "ɡ", HH: "h", IH: "ɪ", IY: "i",
  JH: "dʒ", K: "k", L: "l", M: "m", N: "n", NG: "ŋ",
  OW: "oʊ", OY: "ɔɪ", P: "p", R: "r", S: "s", SH: "ʃ",
  T: "t", TH: "θ", UH: "ʊ", UW: "u", V: "v", W: "w",
  Y: "j", Z: "z", ZH: "ʒ",
};

function phonesToIpaList(phones: string[]): string[] {
  const out: string[] = [];
  for (const ph of phones) {
    const sym = ARPABET_TO_IPA[ph.replace(/\d+/g, "").toUpperCase()];
    if (sym) out.push(sym);
  }
  return out;
}

function phonesToIpa(phones: string[]): string {
  const parts = phonesToIpaList(phones);
  return parts.length ? "/" + parts.join("") + "/" : "";
}

/**
 * The acoustic model stores raw ARPAbet diffs like `expected: [IH0 N] -> heard:
 * [unclear]`. That is not meaningful to a learner, so translate it into a
 * short Vietnamese explanation with IPA symbols. Returns null when the text is
 * not in that raw format (e.g. LLM already wrote a proper Vietnamese issue).
 */
function humanizeRawPhonemeDiff(issue: string | undefined): string | null {
  if (!issue) return null;
  const m = issue.match(/^\s*expected:\s*\[([^\]]*)\]\s*->\s*heard:\s*\[([^\]]*)\]\s*$/i);
  if (!m) return null;
  const expected = m[1].split(/\s+/).filter((p) => p && p.toLowerCase() !== "unclear");
  const heard = m[2].split(/\s+/).filter((p) => p && p.toLowerCase() !== "unclear");
  const expectedIpa = phonesToIpa(expected);
  const heardIpa = phonesToIpa(heard);
  if (!heard.length) {
    return expectedIpa
      ? `Bạn chưa đọc rõ âm ${expectedIpa} — máy không nhận diện được âm nào trong từ này.`
      : "Bạn chưa đọc rõ từ này — máy không nhận diện được âm nào.";
  }
  const expectedParts = phonesToIpaList(expected);
  const heardParts = phonesToIpaList(heard);
  const base = (arr: string[]) => arr.map((p) => p.replace(/\d+/g, ""));
  if (base(expected).join(" ") === base(heard).join(" ")) {
    return `Phát âm đúng âm ${expectedIpa} nhưng chưa rõ nét — hãy đọc chậm và nhấn rõ từng âm.`;
  }
  const missing = expectedParts.filter((p) => !heardParts.includes(p));
  const extra = heardParts.filter((p) => !expectedParts.includes(p));
  if (extra.length && !missing.length) {
    return `Nghe thành ${heardIpa} thay vì ${expectedIpa} — có âm thừa, hãy bỏ âm đó khi đọc.`;
  }
  if (missing.length && !extra.length) {
    return `Nghe thành ${heardIpa} thay vì ${expectedIpa} — bạn đã lược mất âm ${missing.join(", ")}.`;
  }
  const pairs: string[] = [];
  for (let k = 0; k < Math.min(expectedParts.length, heardParts.length); k++) {
    if (expectedParts[k] !== heardParts[k]) pairs.push(`/${expectedParts[k]}/ thành /${heardParts[k]}/`);
  }
  if (pairs.length) {
    return `Nghe thành ${heardIpa} thay vì ${expectedIpa} — bạn đọc sai ${pairs.slice(0, 2).join(", ")}.`;
  }
  return `Nghe thành ${heardIpa} thay vì ${expectedIpa} — hãy luyện lại các âm này.`;
}

/**
 * Keep pronunciation feedback to the approved two-sentence shape: one general
 * error sentence ("Bạn phát âm thành ... thay vì ...") and one "Hãy luyện ..."
 * fix sentence. Some AI replies include an extra middle sentence that breaks
 * the error down phoneme by phoneme; that level of detail is not needed in the
 * UI. Already-short issues are returned unchanged.
 */
function simplifyPronunciationIssue(issue: string | undefined): string | null {
  if (!issue) return null;
  const text = issue.trim();
  if (!text) return null;
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 2) return text;
  const general = sentences.find((s) =>
    /^(Bạn phát âm thành|Bạn chưa đọc rõ|Nghe thành)\b/i.test(s)
  );
  const fix = sentences.find((s) => /^(Hãy luyện|Hãy|Cần)\b/i.test(s));
  return general && fix ? `${general} ${fix}` : text;
}

/** Readable issue text for a flagged pronunciation word. */
function pronunciationIssueText(fw: {
  word: string;
  score?: number;
  detected_phonemes?: string;
  ipa?: string;
}): string {
  const human = humanizeRawPhonemeDiff(fw.detected_phonemes);
  if (human) return human;
  if (fw.detected_phonemes) return fw.detected_phonemes;
  const ipa = fw.ipa ? ` (${fw.ipa})` : "";
  return `Điểm phát âm ${typeof fw.score === "number" ? fw.score.toFixed(0) : "?"}/100${ipa} — từ "${fw.word}" chưa được phát âm rõ, hãy luyện lại.`;
}

function highlightText(text: string, k: number) {
  const parts = text.split(/(\b\d+(?:[.,]\d+)?\s*(?:WPM|%|giây|s|tuần|phút|lần|điểm)?\b)/g);
  return parts.map((seg, i) =>
    /\b\d/.test(seg) ? (
      <b key={`${k}-${i}`} className="font-extrabold text-ink">
        {seg}
      </b>
    ) : (
      <span key={`${k}-${i}`}>{seg}</span>
    )
  );
}

function formatTime(seconds: number) {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** TTS state shared by the sample-answer buttons (play / pause / resume). */
interface TtsState {
  /** key of the utterance currently loaded (or paused) */
  key: string | null;
  playing: boolean;
}

function useSpeechA() {
  const [tts, setTts] = useState<TtsState>({ key: null, playing: false });
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    setTts({ key: null, playing: false });
  }, []);

  const toggle = useCallback(
    (key: string, text: string, rate = 1) => {
      if (typeof window === "undefined" || !window.speechSynthesis) return;
      const synth = window.speechSynthesis;
      // Same utterance → pause / resume.
      if (tts.key === key && utterRef.current) {
        if (tts.playing) {
          synth.pause();
          setTts((s) => ({ ...s, playing: false }));
        } else {
          synth.resume();
          setTts((s) => ({ ...s, playing: true }));
        }
        return;
      }
      // Different utterance → start fresh.
      synth.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = rate;
      u.onend = () => setTts({ key: null, playing: false });
      u.onerror = () => setTts({ key: null, playing: false });
      utterRef.current = u;
      setTts({ key, playing: true });
      synth.speak(u);
    },
    [tts]
  );

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  return { tts, toggle, stop };
}

function scoreOf(grading: GradingResult, key: CriterionKey) {
  return (grading.scores as unknown as Record<string, number>)[key] ?? null;
}

// ---- saved phrases (localStorage) ------------------------------------------
const PHRASES_KEY = "saved_phrases";

interface SavedPhrase {
  text: string;
  meaning?: string;
  savedAt: number;
}

function loadSavedPhrases(): SavedPhrase[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PHRASES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedPhrase[]) : [];
  } catch {
    return [];
  }
}

function persistSavedPhrases(list: SavedPhrase[]) {
  try {
    window.localStorage.setItem(PHRASES_KEY, JSON.stringify(list));
  } catch {
    /* ignore quota / privacy errors */
  }
}

function DownloadIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 21h14" />
    </svg>
  );
}

function SaveIcon({ saved }: { saved: boolean }) {
  if (saved) {
    return (
      <svg
        viewBox="0 0 24 24"
        width="14"
        height="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4.5 12.5 9.5 17.5 19.5 7" />
      </svg>
    );
  }
  return <DownloadIcon />;
}

/** Case-insensitive whole-word/phrase containment check. */
function containsWholePhrase(haystack: string, needle: string): boolean {
  const h = haystack.toLowerCase();
  const n = needle.toLowerCase().trim();
  if (!n) return false;
  const esc = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9'])${esc}([^a-z0-9']|$)`, "i").test(h);
}

/**
 * Extract (original -> corrected) pairs stated in a DeepSeek grammar
 * explanation, e.g.:
 *   "Dùng 'studying' thay cho 'study'..."      -> study -> studying
 *   "Bỏ 'best' vì ..."                          -> best -> (removed)
 *   "Thêm 'close' để ..."                       -> (added) -> close
 *   "Sửa 'by shooting' thành 'through my studies'" -> by shooting -> through my studies
 * The explanation is the ground truth of what is wrong; the corrected
 * sentence is often a whole rewrite that would produce bogus diffs.
 */
function changesFromExplanation(explanation: string): { original: string; corrected: string }[] {
  const out: { original: string; corrected: string }[] = [];
  const seen = new Set<string>();
  const push = (original: string, corrected: string) => {
    const key = `${original}→${corrected}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ original, corrected });
  };
  const text = explanation ?? "";
  const clauses = text.split(/[.;]\s+/).filter((c) => c.trim());
  for (const clause of clauses) {
    // "Bỏ 'X'" / "Xoá 'X'" / "remove 'X'"  -> original X, removed
    const dropped = clause.match(/(?:bỏ|xoá|xóa|loại bỏ|remove)\s+['"‘“]([^'"’”]+)['"’”]/iu);
    if (dropped) {
      push(dropped[1].trim(), "");
      continue;
    }
    // "Thêm 'X'" / "add 'X'"  -> added X
    const added = clause.match(/(?:thêm|add)\s+['"‘“]([^'"’”]+)['"’”]/iu);
    if (added) {
      push("", added[1].trim());
      continue;
    }
    // "Dùng 'X' ... thay cho 'Y'" -> original Y, corrected X
    const repl = clause.match(
      /['"‘“]([^'"’”]+)['"’”][^.;]*?(?:thay cho|thay thế cho|thay vì)\s*['"‘“]([^'"’”]+)['"’”]/iu
    );
    if (repl) {
      push(repl[2].trim(), repl[1].trim());
      continue;
    }
    // "Sửa 'X' thành 'Y'" -> original X, corrected Y
    const changeTo = clause.match(/['"‘“]([^'"’”]+)['"’”]\s*thành\s*['"‘“]([^'"’”]+)['"’”]/iu);
    if (changeTo) {
      push(changeTo[1].trim(), changeTo[2].trim());
      continue;
    }
    const forPattern = clause.match(
      /['"‘“]([^'"’”]+)['"’”]\s*\(?\s*(?:for|instead of)\s*['"‘“]([^'"’”]+)['"’”]/iu
    );
    if (forPattern) {
      push(forPattern[2].trim(), forPattern[1].trim());
      continue;
    }
  }
  return out;
}

/** Tokenise text into lowercase word tokens (keeps apostrophes). */
function wordTokens(text: string): string[] {
  return (text.match(/[A-Za-z0-9']+/g) ?? []).map((w) => w.toLowerCase());
}

/**
 * Word-level diff between an original sentence and its correction. Returns
 * the changed original tokens plus the corrected replacement for each
 * (surrounding words are kept). Used so a grammar card only shows the words
 * that actually changed instead of reprinting the whole sentence.
 */
function wordChanges(
  original: string,
  corrected: string
): { original: string; corrected: string }[] {
  const a = wordTokens(original);
  const b = wordTokens(corrected);
  // LCS table.
  const n = a.length;
  const m = b.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const changes: { original: string; corrected: string }[] = [];
  let i = 0;
  let j = 0;
  const origWords = original.match(/[A-Za-z0-9']+/g) ?? [];
  const corrWords = corrected.match(/[A-Za-z0-9']+/g) ?? [];
  let gapO: string[] = [];
  let gapC: string[] = [];
  const flush = () => {
    if (gapO.length || gapC.length) {
      changes.push({ original: gapO.join(" "), corrected: gapC.join(" ") });
      gapO = [];
      gapC = [];
    }
  };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (i < n && j < m) {
      if (dp[i + 1][j] >= dp[i][j + 1]) {
        gapO.push(origWords[i]);
        i++;
      } else {
        gapC.push(corrWords[j]);
        j++;
      }
    } else if (i < n) {
      gapO.push(origWords[i]);
      i++;
    } else {
      gapC.push(corrWords[j]);
      j++;
    }
  }
  flush();
  return changes.filter((c) => c.original || c.corrected);
}

export interface GrammarChange {
  id: string;
  changes: { original: string; corrected: string }[];
  /** The original sentence as quoted by the examiner (used to anchor highlights). */
  sentence?: string;
}

function ScanResult({
  result,
  selectedFix,
  onSelectFix,
  onSelectPron,
  grammarChanges,
}: {
  result: SubmissionResult;
  selectedFix: string | null;
  /**
   * `clickedId` is always the error that was clicked, even when the click
   * clears the selection (id === null), so the parent can keep the correction
   * in view for both states.
   */
  onSelectFix: (id: string | null, clickedId?: string) => void;
  onSelectPron: (word: string, at?: number) => void;
  grammarChanges: GrammarChange[];
}) {
  const transcript = result.acoustic_details?.transcript ?? "";
  const metrics = result.acoustic_details?.metrics;
  const flagged = metrics?.mispronounced_words ?? [];
  const feedback = result.grading.detailed_feedback ?? {};
  const grammar = feedback.grammatical_range_accuracy?.grammar_corrections ?? [];
  const vocab = feedback.lexical_resource?.upgraded_vocabulary ?? [];
  const priority = feedback.pronunciation?.priority_words_to_practice;

  // Build the full pronunciation fix list (priority words + any flagged word
  // that the LLM did not include). Used so every yellow-underlined word in the
  // transcript is clickable and has a matching fix card.
  const allPriority = (() => {
    const list = [...(priority ?? [])];
    const seen = new Set(list.map((w) => normalizeWord(w.word)));
    for (const fw of flagged) {
      const key = normalizeWord(fw.word);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        word: fw.word,
        ipa: fw.ipa ?? "",
        issue: pronunciationIssueText(fw),
      });
    }
    return list;
  })();

  // Locate the examiner's quoted sentence in the transcript (trimming leading
  // context words when the quote carries extra words the candidate never said).
  const findSentence = (original: string): { base: number; sentence: string } | null => {
    const trimmed = (original ?? "").trim();
    if (!trimmed) return null;
    const lowerT = transcript.toLowerCase();
    let base = lowerT.indexOf(trimmed.toLowerCase());
    let sentence = trimmed;
    if (base === -1) {
      const toks = trimmed.split(/\s+/);
      for (let k = 1; k < toks.length - 1; k++) {
        const cand = toks.slice(k).join(" ");
        const at = lowerT.indexOf(cand.toLowerCase());
        if (at !== -1) {
          base = at;
          sentence = cand;
          break;
        }
      }
    }
    if (base === -1) return null;
    return { base, sentence };
  };


  // Pronunciation issues keyed by lowercase word (lowest score wins on repeats).
  const byWord = useMemo(() => {
    const map = new Map<string, { score: number; ipa?: string }>();
    for (const w of flagged) {
      const k = normalizeWord(w.word);
      if (!k) continue;
      const prev = map.get(k);
      if (!prev || w.score < prev.score) map.set(k, { score: w.score, ipa: w.ipa });
    }
    return map;
  }, [flagged]);

  // Grammar highlights: one purple box per grammar correction covering the
  // whole quoted original sentence as it appears in the transcript. Boxing only
  // the word-diff fragments splits one error into disconnected boxes, so the
  // sentence stays whole; vocabulary fixes inside the sentence are rendered as
  // nested blue boxes.
  type GrammarSeg = { id: string; span: string; corr: string; start: number; end: number };
  const grammarSegs = useMemo<GrammarSeg[]>(() => {
    const out: GrammarSeg[] = [];
    grammar.forEach((g, i) => {
      const found = findSentence(g.original_sentence ?? "");
      if (!found) return;
      out.push({
        id: `g${i}`,
        span: found.sentence,
        corr: g.corrected_sentence ?? "",
        start: found.base,
        end: found.base + found.sentence.length,
      });
    });
    // Grammar boxes must not overlap each other; keep the wider one when a
    // later correction repeats a phrase already covered.
    const sorted = [...out].sort((a, b) => (b.end - b.start) - (a.end - a.start));
    const kept: GrammarSeg[] = [];
    for (const s of sorted) {
      if (kept.some((k) => s.start < k.end && k.start < s.end)) continue;
      kept.push(s);
    }
    return kept.sort((a, b) => a.start - b.start);
  }, [grammar, transcript]);

  type VocabSpan = { id: string; span: string; corr: string; start: number };
  const vocabSpans = useMemo<VocabSpan[]>(() => {
    const out: VocabSpan[] = [];
    const lowerT = transcript.toLowerCase();
    vocab.forEach((v, i) => {
      const span = (v.original ?? "").trim();
      if (!span) return;
      const at = lowerT.indexOf(span.toLowerCase());
      if (at === -1) return;
      out.push({ id: `v${i}`, span: transcript.slice(at, at + span.length), corr: v.suggested ?? "", start: at });
    });
    return out;
  }, [vocab, transcript]);

  type Seg =
    | { type: "text"; text: string }
    | {
        type: "span";
        id: string;
        kind: "grammar" | "vocab";
        text: string;
        span: string;
        inner?: { id: string; text: string }[];
        splits?: { id: string; text: string }[];
      };
  const segments = useMemo<Seg[]>(() => {
    // Non-overlapping top-level spans: grammar boxes first, then vocabulary
    // spans outside every grammar box. Vocabulary fully inside a grammar box is
    // nested inside it. A vocabulary span that only partially overlaps a
    // grammar box is NOT clipped: its whole phrase is rendered as a vocabulary
    // box clone over the containing grammar box (`splits`), so the learner sees
    // the complete vocabulary error even when the grammar box covers part of it.
    const top: { type: "grammar" | "vocab"; start: number; end: number; id: string; span: string; text: string }[] = [];
    for (const g of grammarSegs) {
      top.push({ type: "grammar", start: g.start, end: g.end, id: g.id, span: g.span, text: g.corr });
    }
    for (const v of vocabSpans) {
      const vEnd = v.start + v.span.length;
      const fullyInside = grammarSegs.some((g) => v.start >= g.start && vEnd <= g.end);
      if (fullyInside) continue;
      const partial = grammarSegs.find((g) => v.start < g.end && g.start < vEnd);
      if (partial) continue;
      top.push({ type: "vocab", start: v.start, end: vEnd, id: v.id, span: v.span, text: v.corr });
    }
    top.sort((a, b) => a.start - b.start);

    const out: Seg[] = [];
    let pos = 0;
    for (const best of top) {
      if (best.start < pos) continue;
      if (best.start > pos) out.push({ type: "text", text: transcript.slice(pos, best.start) });
      if (best.type === "grammar") {
        const inner = vocabSpans
          .filter((v) => v.start >= best.start && v.start + v.span.length <= best.end)
          .map((v) => ({ id: v.id, text: v.span }));
        const splits = vocabSpans
          .filter((v) => v.start < best.end && best.start < v.start + v.span.length)
          .map((v) => ({ id: v.id, text: v.span }));
        out.push({ type: "span", id: best.id, kind: "grammar", text: best.span, span: best.text, inner, splits });
      } else {
        out.push({ type: "span", id: best.id, kind: "vocab", text: best.span, span: best.text });
      }
      pos = best.end;
    }
    if (pos < transcript.length) out.push({ type: "text", text: transcript.slice(pos) });
    return out;
  }, [transcript, grammarSegs, vocabSpans]);
  // --- Unified selection model (mirrors mockups/proposal_error_click_states_v3) ---
  // The selected error looks exactly like its normal state; every other error
  // and plain transcript text dims to 0.45. A nested error keeps its containing
  // grammar/vocab box opaque while dimming its siblings inside that box.
  const priorityWords = allPriority;
  // selectedFix for a pronunciation word is `p{idx}@{start}` where start is
  // the exact character offset that was clicked — two occurrences of the same
  // word (e.g. "can" appearing 4 times) are distinct fixes.
  const selectedPronInfo = useMemo(() => {
    if (!selectedFix || !selectedFix.startsWith("p")) return null;
    const [num, atStr] = selectedFix.slice(1).split("@");
    const idx = Number(num);
    const at = atStr !== undefined ? Number(atStr) : null;
    const p = priorityWords[idx];
    if (!p) return null;
    return { idx, word: normalizeWord(p.word), at };
  }, [selectedFix, priorityWords]);
  const selectedPron = selectedPronInfo?.word ?? null;
  const selectedPronStart = selectedPronInfo?.at ?? null;

  // Render a plain text chunk as whitespace-preserving word tokens with
  // pronunciation marks. `dimmed` dims every token (plain or pronounced).
  // `dimSelector` is called for a mispronounced token and returns true when
  // that token should stay normal (e.g. it is itself the selected error).
  const renderWords = (
    text: string,
    keyPrefix: string,
    dimmed = false,
    textStart = -1
  ) => {
    const toks = text.split(/(\s+)/);
    let offset = 0;
    return toks.map((tok, i) => {
      const tokStart = textStart >= 0 ? textStart + offset : -1;
      offset += tok.length;
      if (/^\s+$/.test(tok)) return tok;
      const clean = normalizeWord(tok);
      const hit = clean ? byWord.get(clean) : undefined;
      if (!hit) {
        return <span key={`${keyPrefix}-${i}`} style={dimmed ? { opacity: 0.45 } : undefined}>{tok}</span>;
      }
      const ipaInfo = clean ? findIpa(clean, allPriority) : null;
      const ipa = (hit.ipa || ipaInfo?.ipa || "").trim();
      // Exactly the clicked occurrence is highlighted (matched by transcript
      // character offset). Other occurrences of the same word dim like any
      // other error.
      const isSelectedWord =
        !!selectedPron && selectedPron === clean && selectedPronStart !== null && tokStart === selectedPronStart;
      const isOtherSelectedPronOccurrence =
        !!selectedPron && selectedPron === clean && !isSelectedWord;
      const tokenDim = dimmed;
      const effectiveDim = isSelectedWord ? false : tokenDim || isOtherSelectedPronOccurrence;
      return (
        <span key={`${keyPrefix}-${i}`} style={effectiveDim ? { opacity: 0.45 } : undefined}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectPron(clean, tokStart);
            }}
            title="Bấm để xem lỗi phát âm và luyện"
            className={`${
              isSelectedWord ? "px-[3px] font-bold" : ""
            } ${wordClass(hit.score)} hover:opacity-80`}
            style={
              isSelectedWord
                ? {
                    color: "rgb(var(--amber-deep))",
                    backgroundColor: "rgb(var(--amber-soft))",
                    textDecorationColor: "rgb(var(--amber-deep))",
                    boxShadow: "0 0 0 2px rgb(var(--amber))",
                    borderRadius: 4,
                    paddingLeft: 3,
                    paddingRight: 3,
                    borderBottom: "2px solid rgb(var(--amber-deep))",
                  }
                : undefined
            }
          >
            {tok}
          </button>
          {ipa && (
            <span
              className="ml-1 inline-block rounded-md bg-brand-soft px-1.5 align-baseline text-[12.5px] font-bold leading-tight text-brand-deep"
              style={isSelectedWord ? undefined : effectiveDim ? { opacity: 0.45 } : undefined}
            >
              {ipa}
            </span>
          )}
        </span>
      );
    });
  };

  // Render a segment body made of plain text, nested vocabulary pieces, and
  // vocabulary boxes that only partially overlap the containing grammar box
  // (rendered as an inline visual clone of a vocabulary box, sitting above the
  // grammar box's bottom border so the whole vocabulary phrase stays visible
  // without cutting its overlap away). `dimRest` dims plain chunks and every
  // non-selected nested vocab; `activeNestedId` is the selected nested vocab.
  const renderNested = (
    text: string,
    pieces: { id: string; text: string }[],
    splits: { id: string; text: string }[],
    keyPrefix: string,
    activeNestedId: string | null,
    dimRest: boolean,
    textStart: number
  ) => {
    // Merge inner pieces and partial-overlap splits into one sorted list of
    // decorations with local offsets inside `text`.
    type Dec = {
      id: string;
      text: string;
      at: number;
      kind: "inner" | "split";
      parentStart: number;
    };
    const decs: Dec[] = [];
    for (const v of pieces) {
      const at = text.toLowerCase().indexOf(v.text.toLowerCase());
      if (at >= 0) decs.push({ id: v.id, text: text.slice(at, at + v.text.length), at, kind: "inner", parentStart: textStart });
    }
    for (const v of splits) {
      // A partially-overlapping vocabulary phrase may start before this
      // grammar box. Its visible part inside the box starts at the first
      // overlapping word, so slice from the box's start at that word.
      const lowerText = text.toLowerCase();
      const lowerPhrase = v.text.toLowerCase();
      let at = lowerText.indexOf(lowerPhrase);
      let phraseText = v.text;
      if (at < 0) {
        const tokens = lowerPhrase.split(/\s+/);
        for (const tok of tokens) {
          const pos = lowerText.indexOf(tok);
          if (pos >= 0) {
            at = pos;
            // Original-cased tail of the phrase starting at that word.
            const origTokens = v.text.split(/\s+/);
            const tokIndex = tokens.indexOf(tok);
            phraseText = origTokens.slice(tokIndex).join(" ");
            break;
          }
        }
      }
      if (at >= 0) {
        const tail = phraseText.slice(0, Math.min(phraseText.length, text.length - at));
        decs.push({ id: v.id, text: tail, at, kind: "split", parentStart: textStart });
      }
    }
    decs.sort((a, b) => a.at - b.at);

    const nodes: ReactNode[] = [];
    let cursor = 0;
    const plain = (chunk: string, key: string, isDim: boolean, start: number) => {
      // A chunk that contains the selected pron occurrence must stay opaque so
      // the amber highlight remains visible.
      if (
        !!selectedPronStart &&
        selectedPronStart >= start &&
        selectedPronStart < start + chunk.length
      ) {
        return renderWords(chunk, `${keyPrefix}-${key}`, false, start);
      }
      return renderWords(chunk, `${keyPrefix}-${key}`, isDim, start);
    };

    for (const d of decs) {
      const vStart = textStart + d.at;
      // A nested split vocab counts as selected when the fix card selects it,
      // and `renderNested` also keeps it opaque via activeNestedId.
      const isInnerSelected = activeNestedId === d.id || selectedFix === d.id;
      const containsSelectedPron =
        !!selectedPronStart && selectedPronStart >= vStart && selectedPronStart < vStart + d.text.length;
      if (d.at > cursor) {
        nodes.push(plain(text.slice(cursor, d.at), `${keyPrefix}-${cursor}`, dimRest, textStart + cursor));
      }
      const word = d.text;
      // A split (partially-overlapping) vocabulary piece covers the grammar
      // box's border where it overlaps it; its bottom is left open there so
      // the enclosing grammar border continues underneath instead of showing
      // two stacked borders.
      const isSplit = d.kind === "split";
      // Splits that stick out of the grammar box keep the blue underline on
      // their overhanging part; this inline approximation hides the bottom
      // border under the whole split so the enclosing grammar border is not
      // doubled.
      const vocabStyle: React.CSSProperties = {
        display: "inline",
        background: "rgb(var(--vocab-soft))",
        borderBottom: isSplit ? "none" : "2px solid rgb(var(--vocab))",
        borderRadius: 4,
        padding: "0 3px",
        fontWeight: 700,
        boxDecorationBreak: "clone",
        WebkitBoxDecorationBreak: "clone",
        opacity: dimRest && !isInnerSelected && !containsSelectedPron ? 0.45 : 1,
      };
      nodes.push(
        <span
          key={`${d.kind}-${d.id}-${d.at}`}
          role="button"
          tabIndex={0}
          onClick={(e) => {
            e.stopPropagation();
            onSelectFix(selectedFix === d.id ? null : d.id, d.id);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.stopPropagation();
              onSelectFix(selectedFix === d.id ? null : d.id, d.id);
            }
          }}
          title="Bấm để xem gợi ý sửa từ vựng"
          className="cursor-pointer text-vocab"
          style={vocabStyle}
        >
          {renderWords(word, `${keyPrefix}-v${d.at}`, !isInnerSelected && dimRest, vStart)}
        </span>
      );
      cursor = d.at + d.text.length;
    }
    if (cursor < text.length) {
      nodes.push(plain(text.slice(cursor), `${keyPrefix}-end`, dimRest, textStart + cursor));
    }
    return nodes;
  };

  return (
    <div>
      <p className="text-[17px] leading-[2.05] text-ink">
        {segments.map((seg, i) => {
          if (seg.type === "text") {
            return (
              <span
                key={i}
                style={
                  selectedFix && transcript.indexOf(seg.text) !== selectedPronStart &&
                  !(selectedPronStart !== null && transcript.indexOf(seg.text) >= 0 &&
                    selectedPronStart >= transcript.indexOf(seg.text) &&
                    selectedPronStart < transcript.indexOf(seg.text) + seg.text.length)
                    ? { opacity: 0.45 }
                    : undefined
                }
              >
                {renderWords(seg.text, `t${i}`, !!selectedFix, transcript.indexOf(seg.text))}
              </span>
            );
          }
          const isGrammar = seg.kind === "grammar";
          const inner: { id: string; text: string }[] = isGrammar ? seg.inner ?? [] : [];
          const splits: { id: string; text: string }[] = isGrammar ? seg.splits ?? [] : [];
          const isSelectedSelf = selectedFix === seg.id;
          // The selected pron word may be inside this segment.
          const segStart = grammarSegs.find((g) => g.id === seg.id)?.start ?? vocabSpans.find((v) => v.id === seg.id)?.start ?? transcript.indexOf(seg.text);
          const pronInside =
            !!selectedPronStart && selectedPronStart >= segStart && selectedPronStart < segStart + seg.text.length;
          // Does this box contain a selected nested error (nested vocab, a
          // partially-overlapping vocab split, or a pron token inside it)? If
          // so the box stays opaque (opacity 1) and only its other words dim.
          const containsSelectedNested =
            !!selectedFix &&
            ((inner || []).some((x) => x.id === selectedFix) ||
              (splits || []).some((x) => x.id === selectedFix) ||
              pronInside);
          const dimWhole =
            !!selectedFix && !isSelectedSelf && !containsSelectedNested;

          let body: ReactNode;
          if (isGrammar && (inner.length > 0 || splits.length > 0)) {
            if (!selectedFix) {
              // Normal state: nothing dimmed, nested vocabulary keeps its
              // opaque blue fill inside the grammar box.
              body = renderNested(seg.text, inner, splits, `g${i}`, null, false, segStart);
            } else if (isSelectedSelf || containsSelectedNested) {
              // Whole grammar box selected or a nested error selected: keep
              // the box opaque, dim siblings except the selected nested vocab.
              const activeNested =
                containsSelectedNested && !isSelectedSelf
                  ? inner.find((x) => x.id === selectedFix)?.id ??
                    splits.find((x) => x.id === selectedFix)?.id ??
                    null
                  : null;
              body = renderNested(seg.text, inner, splits, `g${i}`, activeNested, isSelectedSelf ? false : true, segStart);
            } else {
              // Other grammar box: dim everything inside.
              body = renderNested(seg.text, inner, splits, `g${i}`, null, true, segStart);
            }
          } else {
            body = renderWords(seg.text, `s${i}`, dimWhole, segStart);
          }

          return (
            <span
              key={i}
              role="button"
              tabIndex={0}
              onClick={() => onSelectFix(selectedFix === seg.id ? null : seg.id, seg.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectFix(selectedFix === seg.id ? null : seg.id, seg.id);
                }
              }}
              title="Bấm để xem gợi ý sửa"
              className={`cursor-pointer whitespace-normal text-left align-baseline ${
                isGrammar ? "text-gram" : "text-vocab"
              }`}
              style={{
                display: "inline",
                background: isGrammar
                  ? "rgb(var(--gram-soft) / 0.28)"
                  : "rgb(var(--vocab-soft) / 0.28)",
                borderBottom: `2px solid rgb(var(${isGrammar ? "--gram" : "--vocab"}))`,
                borderRadius: 4,
                padding: "0 4px",
                fontWeight: 600,
                lineHeight: 1.5,
                boxDecorationBreak: "clone",
                WebkitBoxDecorationBreak: "clone",
                opacity: dimWhole ? 0.45 : undefined,
              }}
            >
              {body}
            </span>
          );
        })}
      </p>

      {/* Legend: category names only, no score ranges */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3 text-[13px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-5 rounded-[3px] bg-danger-soft" />
          Phát âm
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-5 rounded-[3px] bg-gram/15" />
          Ngữ pháp
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-5 rounded-[3px] bg-vocab/15" />
          Từ vựng
        </span>
      </div>

    </div>
  );
}

/**
 * Render feedback text with calm, scheme-B typography: the body is neutral ink;
 * IPA transcriptions are italic serif and quoted English phrases are italic
 * bold — no extra colours in the feedback body (colour lives in fix cards and
 * category tags only).
 */
function renderRichText(text: string, keyPrefix = "rt") {
  if (!text) return null;
  // Tokens, in one pass: IPA /.../ ; quoted English '...' ; numbers with units.
  const re =
    /(\/[^/\n]{1,60}\/)|(['"‘“][^'"’”\n]{1,120}['"’”])|(\b\d+(?:[.,]\d+)?\s*(?:WPM|%|giây|s|tuần|phút|lần|điểm)?\b)/g;
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(<span key={`${keyPrefix}-p${i++}`}>{text.slice(last, m.index)}</span>);
    const tok = m[0];
    if (m[1]) {
      // IPA transcription: italic serif, neutral ink (scheme B).
      out.push(
        <em key={`${keyPrefix}-ipa${i++}`} className="font-serif font-semibold not-italic text-ink">
          {tok}
        </em>
      );
    } else if (m[2]) {
      // Quoted English phrase: italic, bold, neutral ink.
      out.push(
        <em key={`${keyPrefix}-q${i++}`} className="font-semibold text-ink">
          {tok}
        </em>
      );
    } else {
      // Numbers / metrics: bold ink.
      out.push(
        <b key={`${keyPrefix}-n${i++}`} className="font-extrabold text-ink">
          {tok}
        </b>
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) out.push(<span key={`${keyPrefix}-p${i++}`}>{text.slice(last)}</span>);
  return out;
}

function FeedbackBlock({ data }: { data: CriterionFeedback | undefined }) {
  if (!data) return <p className="text-base text-ink">Chưa có nhận xét.</p>;
  return (
    <div className="space-y-4 text-ink">
      {data.strengths?.length ? (
        <div>
          <h4 className="mb-1.5 text-[18px] font-extrabold text-brand-deep">Điểm mạnh</h4>
          <ul className="list-disc space-y-1.5 pl-5 text-[16px] leading-relaxed text-ink">
            {data.strengths.map((s, i) => (
              <li key={i}>{renderRichText(s, `s${i}`)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {data.weaknesses?.length ? (
        <div>
          <h4 className="mb-1.5 text-[18px] font-extrabold text-amber-deep">Cần cải thiện</h4>
          <ul className="list-disc space-y-1.5 pl-5 text-[16px] leading-relaxed text-ink">
            {data.weaknesses.map((s, i) => (
              <li key={i}>{renderRichText(s, `w${i}`)}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {data.actionable_tip && (
        <div className="rounded-xl border border-brand/30 bg-brand-soft p-3.5 text-[15px] font-semibold leading-relaxed text-brand-deep">
          {renderRichText(data.actionable_tip, "tip")}
        </div>
      )}
      {data.summary && (
        <p className="text-[16px] leading-relaxed text-ink">{renderRichText(data.summary, "sum")}</p>
      )}
    </div>
  );
}

// ---- main component --------------------------------------------------------

/** Decode an audio Blob and reduce it to N normalised amplitude peaks (0..1). */
async function decodePeaks(blob: Blob, buckets = 64): Promise<number[]> {
  const buf = await blob.arrayBuffer();
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  try {
    const audio = await ctx.decodeAudioData(buf);
    const data = audio.getChannelData(0);
    const size = Math.max(1, Math.floor(data.length / buckets));
    const out: number[] = [];
    let max = 0;
    for (let b = 0; b < buckets; b++) {
      const start = b * size;
      const end = Math.min(data.length, start + size);
      let sum = 0;
      for (let i = start; i < end; i++) sum += Math.abs(data[i]);
      const v = end > start ? sum / (end - start) : 0;
      out.push(v);
      if (v > max) max = v;
    }
    // Normalise and add a small floor so silent regions still show a bar.
    return out.map((v) => (max > 0 ? Math.max(0.08, v / max) : 0.08));
  } finally {
    void ctx.close();
  }
}

/** Real waveform drawn on a canvas: bars coloured up to the current progress. */
function Waveform({
  peaks,
  progress,
  onSeek,
}: {
  peaks: number[] | null;
  progress: number;
  onSeek: (ratio: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // Draw on every progress change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || w <= 0) return;
    const dpr = window.devicePixelRatio || 1;
    const h = 44;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Fallback (no decoded audio yet): a flat quiet line of bars.
    const data: number[] = peaks && peaks.length ? peaks : new Array(64).fill(0.35);
    const n = data.length;
    const gap = 2;
    const barW = Math.max(1.5, (w - gap * (n - 1)) / n);
    const brand = "#10B981";
    const idle = "rgba(148,163,184,0.45)";
    const mid = h / 2;
    for (let i = 0; i < n; i++) {
      const ratio = n > 1 ? i / (n - 1) : 0;
      const minH = 3;
      const barH = Math.max(minH, Math.pow(data[i], 0.9) * (h - 6));
      const x = i * (barW + gap);
      ctx.fillStyle = ratio <= progress ? brand : idle;
      const r = Math.min(barW / 2, 2);
      const y = mid - barH / 2;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, barW, barH, r);
      } else {
        ctx.rect(x, y, barW, barH);
      }
      ctx.fill();
    }
  }, [peaks, progress, w]);

  return (
    <div
      ref={wrapRef}
      className="min-w-0 flex-1 cursor-pointer"
      role="slider"
      aria-label="Tiến độ bản ghi âm"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((progress || 0) * 100)}
      tabIndex={0}
      title="Bấm hoặc kéo để tua bản ghi âm"
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
        setDragging(true);
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        const rect = e.currentTarget.getBoundingClientRect();
        onSeek(Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)));
        setDragging(false);
        try {
          (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }}
      onPointerCancel={() => setDragging(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          onSeek(Math.min(1, (progress || 0) + 0.05));
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          onSeek(Math.max(0, (progress || 0) - 0.05));
        }
      }}
    >
      <canvas ref={canvasRef} className="block w-full" />
    </div>
  );
}

export interface ResultContext {
  part?: string;
  question?: string;
  createdAt?: string;
  /** Submission id used to fetch the owner's original recording. */
  audioJobId?: string;
}

export function ResultPanel(
  props: {
    result: SubmissionResult;
    context?: ResultContext;
    onRetry?: () => void;
    /** Called when the user clicks the "Forecast" button in the grading panel. */
    onOpenForecast?: () => void;
    /** When true, the right column shows `forecastNode` instead of the grading panel. */
    showForecast?: boolean;
    /** Forecast bank rendered in the right column when `showForecast` is true. */
    forecastNode?: ReactNode;
    /** Extra content rendered under the left (question/transcript) card. */
    leftExtra?: ReactNode;
    /** Label / handler for the button that leaves forecast mode back to the result. */
    onBackFromForecast?: () => void;
    forecastBackLabel?: string;
  }
) {
  const {
    result,
    context,
    onRetry,
    onOpenForecast,
    showForecast,
    forecastNode,
    leftExtra,
    onBackFromForecast,
    forecastBackLabel,
  } = props;
  const grading = result.grading;
  const feedback = grading.detailed_feedback ?? {};
  const metrics = result.acoustic_details?.metrics;
  const flagged = metrics?.mispronounced_words ?? [];
  const scores = grading.scores;
  const sample = grading.sample_answer;
  const corrected = grading.corrected_answer;
  const resultMascotState: EnglaVoxMascotState =
    (metrics?.average_pronunciation_score ?? 0) >= 85 || (scores?.overall ?? 0) >= 7.5
      ? "victory"
      : (scores?.overall ?? 0) >= 6
        ? "determined"
        : "grumpy";

  const [criterion, setCriterion] = useState<CriterionKey>("fluency_coherence");
  const [panelTab, setPanelTab] = useState<PanelTab>("feedback");
  const speech = useSpeechA();
  const [sampleTab, setSampleTab] = useState<SampleTab>(corrected ? "corrected" : "upgraded");

  // ---- original recording playback ---------------------------------------
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0); // 0..1
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[] | null>(null);

  const audioJobId = context?.audioJobId;

  useEffect(() => {
    // Free the object URL when the panel unmounts or the job changes.
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const tick = () => {
      const el = audioRef.current;
      if (el && isFinite(el.duration) && el.duration > 0) {
        setProgress(el.currentTime / el.duration);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const togglePlay = useCallback(async () => {
    setAudioError(null);
    if (!audioJobId) {
      setAudioError("Không có bản ghi âm cho bài này.");
      return;
    }
    // Already loaded → toggle play/pause on the existing element.
    if (audioRef.current && audioUrl) {
      if (audioRef.current.paused) {
        void audioRef.current.play().catch(() => setAudioError("Không phát được bản ghi âm."));
      } else {
        audioRef.current.pause();
      }
      return;
    }
    setAudioLoading(true);
    try {
      const blob = await getSubmissionAudio(audioJobId);
      const url = URL.createObjectURL(blob);
      setAudioUrl(url);
      // Decode the clip to real waveform peaks (once, cached in state).
      void decodePeaks(blob).then((p) => setPeaks(p)).catch(() => setPeaks(null));
      // Play after the element mounts with the new src.
      requestAnimationFrame(() => {
        const el = audioRef.current;
        if (el) void el.play().catch(() => setAudioError("Không phát được bản ghi âm."));
      });
    } catch {
      setAudioError("Không tải được bản ghi âm.");
    } finally {
      setAudioLoading(false);
    }
  }, [audioJobId, audioUrl]);
  const [selectedFix, setSelectedFix] = useState<string | null>(null);
  const [openWord, setOpenWord] = useState<{
    word: string;
    ipa: string;
    score: number;
    issue?: string;
  } | null>(null);


  const rawGrammarFixes = feedback.grammatical_range_accuracy?.grammar_corrections ?? [];
  const vocabFixes = feedback.lexical_resource?.upgraded_vocabulary ?? [];
  const priorityRaw = feedback.pronunciation?.priority_words_to_practice ?? [];
  // The acoustic model flags many mispronounced words, but the LLM priority list
  // may omit some of them. Include those flagged words so every yellow-underlined
  // word in the transcript has a matching pronunciation fix card and is clickable.
  const priority = useMemo(() => {
    const list = [...priorityRaw];
    const seen = new Set(list.map((w) => normalizeWord(w.word)));
    for (const fw of flagged) {
      const key = normalizeWord(fw.word);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        word: fw.word,
        ipa: fw.ipa ?? "",
        issue: pronunciationIssueText(fw),
      });
    }
    return list;
  }, [priorityRaw, flagged]);

  const grammarFixes = rawGrammarFixes;

  const grammarChanges: GrammarChange[] = useMemo(
    () =>
      grammarFixes.map((g, i) => {
        const stated = changesFromExplanation(g.explanation ?? "").filter(
          (c) => c.original && c.corrected
        );
        // Prefer the changes stated in the explanation (ground truth of what is
        // wrong); fall back to a token diff of the sentences when the
        // explanation has no recognisable pair.
        let all = stated.length
          ? stated
          : wordChanges(g.original_sentence ?? "", g.corrected_sentence ?? "");
        if (!stated.length) {
          // Filter bogus moves: a "deletion" whose word still appears in the
          // corrected sentence is a reorder, not a removal.
          const correctedText = (g.corrected_sentence ?? "").toLowerCase();
          all = all.filter(
            (c) =>
              c.corrected.trim() !== "" ||
              !containsWholePhrase(correctedText, c.original)
          );
        }
        // Drop replacements that belong to a vocabulary fix (same rule as the
        // inline highlight) so grammar cards stay grammar-only.
        const changes = all.filter((c) => {
          const l = c.original.trim().toLowerCase();
          if (!l) return false;
          return !vocabFixes.some(
            (v) => containsWholePhrase(v.original ?? "", l) || containsWholePhrase(v.suggested ?? "", l)
          );
        });
        return { id: `g${i}`, changes, sentence: g.original_sentence ?? "" };
      }),
    [grammarFixes, vocabFixes]
  );

  const totalFixes = grammarFixes.length + vocabFixes.length + priority.length;

  // ---- reveal correction card / return to default view -----------------
  // Scrolling used to happen in a fixed 60ms timeout fired from the click
  // handler. When the click also switched tab/criterion, the card could still
  // be unmounted at that moment, so the first click did not scroll. Requests
  // now stay pending until the card exists in the rendered DOM. Selecting an
  // inline error reveals its correction card; selecting the same error again
  // (deselect) returns the page to the scroll position it had before the first
  // selection.
  const [fixScrollRequest, setFixScrollRequest] = useState<{ id: string; seq: number } | null>(null);
  const fixScrollSeq = useRef(0);
  const fixScrollGeneration = useRef(0);
  const defaultScrollRef = useRef<number | null>(null);
  const requestFixScroll = useCallback((cardId: string) => {
    fixScrollSeq.current += 1;
    setFixScrollRequest({ id: cardId, seq: fixScrollSeq.current });
  }, []);
  const restoreDefaultScroll = useCallback(() => {
    const targetY = defaultScrollRef.current;
    defaultScrollRef.current = null;
    // Invalidate any reveal that may still be waiting for its card to render.
    fixScrollGeneration.current += 1;
    setFixScrollRequest(null);
    if (targetY == null) return;
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      window.scrollTo({ top: targetY, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }, []);

  useEffect(() => {
    if (!fixScrollRequest) return;
    let cancelled = false;
    let raf = 0;
    let attempts = 0;
    const generation = fixScrollGeneration.current;
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tick = () => {
      if (cancelled || fixScrollGeneration.current !== generation) return;
      const el = document.querySelector(`[data-fix-card="${fixScrollRequest.id}"]`);
      if (el) {
        el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
        setFixScrollRequest((cur) => (cur && cur.seq === fixScrollRequest.seq ? null : cur));
        return;
      }
      // Wait up to ~2s for the tab/criterion change to render the card.
      if (attempts++ < 120) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [fixScrollRequest, panelTab, criterion]);

  // A selection made from a correction card does not scroll, so forget any
  // saved "default" position once the selection is cleared by other paths.
  useEffect(() => {
    if (selectedFix === null) defaultScrollRef.current = null;
  }, [selectedFix]);

  // Clicking a highlighted error in the transcript jumps to the "Sửa" tab and
  // highlights the matching fix card. Clicking the same error again clears the
  // highlight and scrolls back to where the user was before selecting it.
  const selectFixFromTranscript = useCallback(
    (id: string | null, clickedId?: string) => {
      setSelectedFix(id);
      const target = clickedId ?? id;
      if (!target) return;
      const isDeselecting = id === null;
      if (isDeselecting) {
        restoreDefaultScroll();
      } else if (defaultScrollRef.current == null) {
        // Remember where the user was before the first error was selected.
        defaultScrollRef.current = window.scrollY;
      }
      // Match the criterion to the clicked fix so the "Sửa" tab filters correctly.
      if (target.startsWith("g")) setCriterion("grammatical_range_accuracy");
      else if (target.startsWith("v")) setCriterion("lexical_resource");
      else if (target.startsWith("p")) setCriterion("pronunciation");
      setPanelTab("fixes");
      if (!isDeselecting) {
        // Pronunciation selection ids carry the clicked character offset
        // (`p{idx}@{start}`); the card itself is keyed `p{idx}`.
        const cardId = target.startsWith("p")
          ? `p${target.slice(1).split("@")[0]}`
          : target;
        requestFixScroll(cardId);
      }
    },
    [requestFixScroll, restoreDefaultScroll]
  );
  const byWordScoreFor = useCallback(
    (word: string) => {
      const flagged = metrics?.mispronounced_words ?? [];
      const hit = flagged.find((m) => normalizeWord(m.word) === normalizeWord(word));
      return hit?.score ?? 0;
    },
    [metrics]
  );

  const selectPronFromTranscript = useCallback(
    (word: string, at?: number) => {
      const idx = priority.findIndex((w) => normalizeWord(w.word) === normalizeWord(word));
      if (idx >= 0) {
        const nextId = pronFixId(idx, at);
        const isDeselecting = selectedFix === nextId;
        setCriterion("pronunciation");
        setPanelTab("fixes");
        if (isDeselecting) {
          // Clicking the exact occurrence that is already selected clears it
          // (same toggle behavior as grammar/vocabulary errors) and returns to
          // the pre-selection scroll position.
          setSelectedFix(null);
          restoreDefaultScroll();
        } else {
          if (defaultScrollRef.current == null) {
            defaultScrollRef.current = window.scrollY;
          }
          setSelectedFix(nextId);
          requestFixScroll(`p${idx}`);
        }
      }
    },
    [priority, requestFixScroll, restoreDefaultScroll, selectedFix]
  );

  const fixCountByCriterion: Record<CriterionKey, number> = {
    fluency_coherence: 0,
    lexical_resource: vocabFixes.length,
    grammatical_range_accuracy: grammarFixes.length,
    pronunciation: priority.length,
  };

  const analysisCount = (key: CriterionKey) => {
    if (key === "pronunciation") {
      const s = (feedback.pronunciation?.summary ?? "").trim();
      return s && !/^chưa có/i.test(s) ? 1 : 0;
    }
    const data = feedback[key];
    return (data?.strengths?.length ?? 0) + (data?.weaknesses?.length ?? 0);
  };

  // ---- vocabulary notebooks ------------------------------------------------
  const [vocabEntries, setVocabEntries] = useState<VocabEntry[]>([]);
  const [vocabNotebooks, setVocabNotebooks] = useState<VocabNotebook[]>([]);
  useEffect(() => {
    const { notebooks, entries } = loadVocabWithMigration();
    setVocabNotebooks(notebooks);
    setVocabEntries(entries);
  }, []);
  const savedSet = useMemo(
    () => new Set(vocabEntries.map((e) => e.phrase.trim().toLowerCase())),
    [vocabEntries]
  );
  // Popover state: which phrase (and at which icon rect) is being saved.
  const [savePopover, setSavePopover] = useState<{
    phrase: string;
    meaning?: string;
    source: "corrected" | "upgraded";
    anchorRect?: { left: number; top: number; right: number; bottom: number };
  } | null>(null);

  const openSavePopover = useCallback(
    (phrase: string, meaning: string | undefined, source: "corrected" | "upgraded", el?: HTMLElement | null) => {
      const r = el?.getBoundingClientRect();
      setSavePopover({
        phrase,
        meaning,
        source,
        anchorRect: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : undefined,
      });
    },
    []
  );

  const closeSavePopover = useCallback(() => setSavePopover(null), []);

  const onPopoverSaved = useCallback((entry: VocabEntry, _nb: VocabNotebook) => {
    setVocabEntries(loadEntries());
    setVocabNotebooks(loadNotebooks());
  }, []);

  if (!result?.grading) return null;

  const hasCorrected = Boolean(corrected?.content);
  const hasUpgraded = Boolean(sample?.content);

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(380px,1fr)] lg:items-start">
        {/* ============ LEFT column: question + answer + extra (attempts) ============ */}
        <div className="space-y-5">
        <div className="rounded-card border border-line bg-surface">
          <div className="flex items-start justify-between gap-3 border-b border-line p-4 lg:p-5">
            <div className="min-w-0">
              <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-extrabold text-brand-deep">
                {context?.part ?? "Speaking"}
              </span>
              <h2 className="mt-1.5 text-[17px] font-extrabold text-ink">
                {context?.question ?? "Câu trả lời của bạn"}
              </h2>
              {context?.createdAt && (
                <div className="mt-1 text-[12px] text-muted">{context.createdAt}</div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <EnglaVoxMascot
                key={resultMascotState}
                state={resultMascotState}
                size={84}
                motion="pop"
                decorative={false}
                className="hidden sm:block"
              />
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="shrink-0 rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-white hover:bg-brand-deep"
                >
                  Nói lại
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 lg:px-5">
            <audio
              ref={audioRef}
              src={audioUrl ?? undefined}
              preload="none"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => {
                setPlaying(false);
                setProgress(0);
              }}
              onError={() => setAudioError("Không phát được bản ghi âm.")}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
              onTimeUpdate={(e) => {
                const d = e.currentTarget.duration;
                if (d && isFinite(d)) setProgress(e.currentTarget.currentTime / d);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => void togglePlay()}
              disabled={audioLoading}
              title={playing ? "Tạm dừng bản ghi âm" : "Nghe lại bản ghi âm"}
              aria-label={playing ? "Tạm dừng bản ghi âm" : "Nghe lại bản ghi âm"}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-white hover:bg-brand-deep disabled:opacity-60"
            >
              {audioLoading ? (
                <span className="block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : playing ? (
                <span className="flex gap-1">
                  <i className="block h-3.5 w-[3px] bg-white" />
                  <i className="block h-3.5 w-[3px] bg-white" />
                </span>
              ) : (
                <PlayIcon size={16} />
              )}
            </button>
            <Waveform
              peaks={peaks}
              progress={progress}
              onSeek={(ratio) => {
                const el = audioRef.current;
                if (el && isFinite(el.duration) && el.duration > 0) {
                  el.currentTime = ratio * el.duration;
                  setProgress(ratio);
                }
              }}
            />
            <span className="shrink-0 text-[12px] tabular-nums text-muted">
              {duration > 0
                ? `${formatTime(progress * duration)} / ${formatTime(duration)}`
                : metrics?.duration_seconds
                  ? `0:00 / ${formatTime(metrics.duration_seconds)}`
                  : ""}
            </span>
          </div>

          <div className="px-4 py-4 lg:px-5">
            <ScanResult
              result={result}
              selectedFix={selectedFix}
              onSelectFix={selectFixFromTranscript}
              onSelectPron={selectPronFromTranscript}
              grammarChanges={grammarChanges}
            />
          </div>
        </div>
        {leftExtra}
        </div>

        {/* ============ RIGHT: grading panel or forecast bank ============ */}
        {showForecast ? (
          <div>{forecastNode}</div>
        ) : (
        <div className="rounded-card border border-line bg-surface p-4 lg:p-5">
          {/* overall */}
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-extrabold tracking-[.06em] text-muted">OVERALL SCORE</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[34px] font-extrabold leading-none text-amber-deep tabular">
                  {scores.overall.toFixed(1)}
                </span>
                <small className="text-[12px] font-semibold text-muted">±0.5</small>
              </div>
            </div>
            {onOpenForecast && (
              <button
                type="button"
                onClick={onOpenForecast}
                className="inline-flex items-center gap-1.5 rounded-[10px] border border-brand/30 bg-brand-soft px-2.5 py-1.5 text-[12.5px] font-extrabold text-brand-deep hover:bg-brand/15"
              >
                <ListIcon size={14} /> Forecast
              </button>
            )}
          </div>

          {/* criteria segmented buttons */}
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CRITERIA.map((c) => {
              const sc = scoreOf(grading, c.key);
              const hasDot = (fixCountByCriterion[c.key] ?? 0) > 0 || analysisCount(c.key) > 0;
              const active = criterion === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    setCriterion(c.key);
                    setPanelTab("feedback");
                  }}
                  className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border px-1.5 py-2 text-[12.5px] font-bold ${
                    active
                      ? "border-brand bg-brand-soft text-brand-deep"
                      : "border-line bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {c.short} {sc != null ? sc.toFixed(1) : "—"}
                  {hasDot && <span className="inline-block h-[7px] w-[7px] rounded-full bg-danger" />}
                </button>
              );
            })}
          </div>

          {/* tabs */}
          <div className="mb-3.5 flex gap-5 border-b border-line">
            {(
              [
                ["feedback", "Nhận xét"],
                ["fixes", `Sửa (${fixCountByCriterion[criterion]})`],
              ] as [PanelTab, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPanelTab(k)}
                className={`border-b-2 px-0.5 py-2.5 text-[14px] font-bold ${
                  panelTab === k
                    ? "border-brand text-ink"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* feedback */}
          {panelTab === "feedback" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-[10px] border border-line px-2.5 py-2 text-[14px] font-bold">
                <span>
                  {CRITERIA.find((c) => c.key === criterion)?.label ?? ""}{" "}
                  {scoreOf(grading, criterion) != null ? scoreOf(grading, criterion)!.toFixed(1) : "—"}
                </span>
                <small className="font-semibold text-muted">
                  {criterion === "pronunciation"
                    ? `${priority.length} từ cần luyện`
                    : criterion === "lexical_resource"
                      ? `${vocabFixes.length} lỗi`
                      : criterion === "grammatical_range_accuracy"
                        ? `${grammarFixes.length} lỗi`
                        : `${analysisCount("fluency_coherence") ? (feedback.fluency_coherence?.weaknesses?.length ?? 0) + " cần cải thiện" : "ổn"}`}
                </small>
              </div>

              {criterion === "pronunciation" ? (
                <div className="space-y-3">
                  <FeedbackBlock data={feedback.pronunciation} />
                </div>
              ) : criterion === "lexical_resource" ? (
                <div className="space-y-3">
                  <FeedbackBlock data={feedback.lexical_resource} />
                </div>
              ) : criterion === "grammatical_range_accuracy" ? (
                <div className="space-y-3">
                  <FeedbackBlock data={feedback.grammatical_range_accuracy} />
                  {(() => {
                    const tips = (feedback.grammatical_range_accuracy as { grammar_improvement?: string[] } | undefined)
                      ?.grammar_improvement;
                    if (!Array.isArray(tips) || !tips.length) return null;
                    return (
                      <div className="rounded-xl border border-brand/30 bg-brand-soft/60 p-3.5 text-[15px] leading-relaxed text-ink">
                        <h4 className="mb-1.5 text-[16px] font-extrabold text-brand-deep">
                          Gợi ý phát triển câu (Speaking)
                        </h4>
                        <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] text-ink">
                          {tips.map((tip, i) => (
                            <li key={i}>{renderRichText(tip, `gimp${i}`)}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <FeedbackBlock data={feedback.fluency_coherence} />
              )}
            </div>
          )}

          {/* fixes: only the currently selected criterion's fixes */}
          {panelTab === "fixes" && (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-[10px] border border-line px-2.5 py-2 text-[13px] font-bold">
                <span>
                  {CRITERIA.find((c) => c.key === criterion)?.label ?? ""} — chỉ lỗi của tiêu chí này
                </span>
                <small className="font-semibold text-muted">
                  {fixCountByCriterion[criterion]} lỗi
                </small>
              </div>
              {criterion === "pronunciation" &&
                priority.map((w, i) => (
                  <div
                    key={`p${i}`}
                    data-fix-card={`p${i}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      // Include the transcript occurrence offset so clicking the
                      // card highlights the matching word in the transcript too.
                      const at = (result.acoustic_details?.transcript ?? "").toLowerCase().indexOf(w.word.toLowerCase());
                      const id = pronFixId(i, at >= 0 ? at : null);
                      setSelectedFix((cur) => (isPronFixOf(cur ?? "", i) ? null : id));
                    }}
                    className={`cursor-pointer rounded-xl border p-3 text-[15px] ${
                      isPronFixOf(selectedFix ?? "", i) ? "border-brand bg-brand-soft" : "border-line"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 rounded-full bg-danger-soft px-2 py-0.5 text-[10px] font-extrabold uppercase text-danger">
                        Phát âm
                      </span>
                      <b className="text-[16px] text-ink">{w.word}</b>
                      <span className="font-serif font-semibold italic text-brand-deep">{w.ipa}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenWord({
                            word: normalizeWord(w.word),
                            ipa: w.ipa,
                            score: byWordScoreFor(w.word),
                            issue:
                              simplifyPronunciationIssue(humanizeRawPhonemeDiff(w.issue) ?? w.issue) ??
                              w.issue,
                          });
                        }}
                        title={`Luyện phát âm ${w.word}`}
                        aria-label={`Luyện phát âm ${w.word}`}
                        className="ml-auto grid h-8 w-8 shrink-0 place-items-center rounded-full border border-brand/30 bg-brand-soft text-brand-deep hover:bg-brand/15"
                      >
                        <MicIcon size={15} />
                      </button>
                    </div>
                    <div className="mt-1.5 text-[14px] leading-relaxed text-ink">
                      {renderRichText(
                        simplifyPronunciationIssue(humanizeRawPhonemeDiff(w.issue) ?? w.issue) ??
                          w.issue,
                        `pf${i}`
                      )}
                    </div>
                  </div>
                ))}
              {criterion === "grammatical_range_accuracy" &&
                grammarFixes.map((g, i) => (
                  <div
                    key={`g${i}`}
                    data-fix-card={`g${i}`}
                    onClick={() => setSelectedFix(selectedFix === `g${i}` ? null : `g${i}`)}
                    className={`cursor-pointer rounded-xl border p-3 text-[15px] ${
                      selectedFix === `g${i}` ? "border-brand bg-brand-soft" : "border-line"
                    }`}
                  >
                    <span className="mr-1.5 rounded-full bg-gram/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-gram">
                      Ngữ pháp
                    </span>
                    {/* Full sentence suggestion (original → corrected) */}
                    {g.original_sentence ? (
                      <div>
                        <span className="text-danger line-through">{g.original_sentence}</span> →{" "}
                        <b className="text-brand-deep">{g.corrected_sentence}</b>
                      </div>
                    ) : null}
                    <div className="mt-1 text-[14px] text-ink">{renderRichText(g.explanation ?? "", `ge${i}`)}</div>
                  </div>
                ))}
              {criterion === "lexical_resource" &&
                vocabFixes.map((v, i) => (
                  <div
                    key={`v${i}`}
                    data-fix-card={`v${i}`}
                    onClick={() => setSelectedFix(selectedFix === `v${i}` ? null : `v${i}`)}
                    className={`cursor-pointer rounded-xl border p-3 text-[15px] ${
                      selectedFix === `v${i}` ? "border-brand bg-brand-soft" : "border-line"
                    }`}
                  >
                    <span className="mr-1.5 rounded-full bg-vocab/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-vocab">
                      Từ vựng
                    </span>
                    <span className="text-danger line-through">{v.original}</span> →{" "}
                    <b className="text-brand-deep">{v.suggested}</b>
                    <div className="mt-1 text-[14px] text-ink">{renderRichText(v.context_explanation ?? "", `ve${i}`)}</div>
                  </div>
                ))}
              {criterion === "fluency_coherence" && (
                <p className="text-[14px] text-muted">
                  Tiêu chí Trôi chảy &amp; Mạch lạc không có danh sách sửa từng lỗi — xem phần Nhận xét.
                </p>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      {savePopover && (
        <SavePhrasePopover
          phrase={savePopover.phrase}
          meaning={savePopover.meaning}
          source={savePopover.source}
          question={context?.question}
          anchorRect={savePopover.anchorRect ?? null}
          onClose={closeSavePopover}
          onSaved={onPopoverSaved}
        />
      )}

      {openWord && (
        <PronunciationModal
          word={openWord.word}
          ipa={openWord.ipa}
          score={openWord.score}
          issue={openWord.issue}
          onClose={() => setOpenWord(null)}
        />
      )}

      {/* ============ BELOW: sample answers (not a criterion) ============ */}
      <div className="overflow-hidden rounded-card border border-line bg-surface">
        <div className="flex gap-5 border-b border-line px-4 lg:px-5">
          {(
            [
              ["corrected", "Câu mẫu đã sửa lỗi"],
              ["upgraded", "Câu mẫu nâng band"],
            ] as [SampleTab, string][]
          )
            .filter(([k]) => (k === "corrected" ? hasCorrected : hasUpgraded))
            .map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSampleTab(k)}
                className={`border-b-2 px-0.5 py-3.5 text-[15px] font-bold ${
                  sampleTab === k
                    ? "border-brand text-ink"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
        </div>

        <div className="p-4 lg:p-5">
          {sampleTab === "corrected" && corrected?.content ? (
            <div className="rounded-xl border border-line bg-surface-2 p-4">
              <div className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
                <b className="text-brand-deep">Câu trả lời của bạn · đã sửa lỗi</b>
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand-deep">
                  Giữ ý của bạn
                </span>
              </div>
              <SampleText
                text={corrected.content}
                phrases={corrected.phrases ?? []}
                savedSet={savedSet}
                onSave={(phrase, meaning, el) => openSavePopover(phrase, meaning, "corrected", el)}
                className="mt-1.5 text-[16px] leading-[1.7] text-ink"
              />
              <div className="mt-2 text-[12.5px] text-muted">
                Chỉ sửa ngữ pháp/từ vựng, giữ nguyên ý của bạn. Các chỗ sửa được tô xanh.
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => speech.toggle("corrected", corrected.content, 1)}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand-soft px-3 py-2 text-[13px] font-bold text-brand-deep"
                >
                  {speech.tts.key === "corrected" && speech.tts.playing ? (
                    <>
                      <PauseIcon size={14} /> Tạm dừng
                    </>
                  ) : (
                    <>
                      <PlayIcon size={14} />{" "}
                      {speech.tts.key === "corrected" ? "Tiếp tục" : "Nghe bản đã sửa"}
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : null}

          {sampleTab === "upgraded" && sample?.content ? (
            <div className="rounded-xl border border-line bg-brand-soft/50 p-4">
              <div className="flex flex-wrap items-center gap-2 text-[14px] text-muted">
                <b className="text-brand-deep">Câu trả lời mẫu nâng band</b>
                <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[11px] font-extrabold text-amber-deep">
                  Band {sample.target_band}
                </span>
              </div>
              <SampleText
                text={sample.content}
                phrases={sample.phrases ?? []}
                savedSet={savedSet}
                onSave={(phrase, meaning, el) => openSavePopover(phrase, meaning, "upgraded", el)}
                className="mt-1.5 text-[16px] leading-[1.7] text-ink"
              />
              <div className="mt-2 text-[12.5px] text-muted">
                Câu mẫu mạch lạc, từ vựng nâng cao hơn ý gốc của bạn.
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => speech.toggle("upgraded", sample.content, 1)}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand-soft px-3 py-2 text-[13px] font-bold text-brand-deep"
                >
                  {speech.tts.key === "upgraded" && speech.tts.playing ? (
                    <>
                      <PauseIcon size={14} /> Tạm dừng
                    </>
                  ) : (
                    <>
                      <PlayIcon size={14} />{" "}
                      {speech.tts.key === "upgraded" ? "Tiếp tục" : "Nghe mẫu"}
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : null}

          {!hasCorrected && !hasUpgraded && (
            <p className="text-[15px] text-muted">Chưa có câu trả lời mẫu.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function SampleText({
  text,
  phrases,
  savedSet,
  onSave,
  className = "",
}: {
  text: string;
  phrases: UsefulPhrase[];
  savedSet: Set<string>;
  onSave: (text: string, meaning?: string, el?: HTMLElement | null) => void;
  className?: string;
}) {
  const usable = phrases.filter((p) => p.text && text.includes(p.text));
  const sorted = [...usable].sort((a, b) => b.text.length - a.text.length);
  // Clicking a phrase inline highlights its matching chip below (does not open
  // the save popover); the popover opens only from the chip.
  const [selectedPhrase, setSelectedPhrase] = useState<string | null>(null);

  const nodes: ReactNode[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    let best: { phrase: UsefulPhrase; at: number } | null = null;
    for (const p of sorted) {
      const at = text.indexOf(p.text, cursor);
      if (at === -1) continue;
      if (!best || at < best.at || (at === best.at && p.text.length > best.phrase.text.length)) {
        best = { phrase: p, at };
      }
    }
    if (!best) {
      nodes.push(text.slice(cursor));
      break;
    }
    if (best.at > cursor) nodes.push(text.slice(cursor, best.at));
    const p = best.phrase;
    nodes.push(
      <button
        key={`${p.text}-${best.at}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setSelectedPhrase((cur) => (cur === p.text ? null : p.text));
        }}
        title={p.meaning ? `${p.text} — ${p.meaning}` : p.text}
        className={`inline-block rounded-[5px] border-b-2 border-dashed border-amber bg-phrase px-1 font-bold text-phrase-ink transition-colors hover:bg-amber-soft ${
          selectedPhrase === p.text ? "ring-2 ring-brand/50" : ""
        }`}
      >
        {p.text}
      </button>
    );
    cursor = best.at + p.text.length;
  }

  return (
    <div>
      <p className={className}>{nodes}</p>
      {usable.length > 0 && (
        <>
          <div className="mt-3 text-[12.5px] font-extrabold uppercase tracking-wide text-muted">
            Cụm hay để lưu
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {usable.map((p) => {
              const isSaved = savedSet.has(p.text.trim().toLowerCase());
              return (
                <button
                  key={p.text}
                  ref={(el) => {
                    if (el && selectedPhrase === p.text) {
                      // Keep the highlighted chip visible in the viewport.
                      const r = el.getBoundingClientRect();
                      if (r.top < 0 || r.bottom > window.innerHeight) {
                        el.scrollIntoView({ behavior: "smooth", block: "center" });
                      }
                    }
                  }}
                  type="button"
                  onClick={(e) => onSave(p.text, p.meaning, e.currentTarget)}
                  className={`inline-flex items-center gap-2 rounded-[10px] border px-2.5 py-1.5 text-[13.5px] font-bold ${
                    isSaved
                      ? "border-brand bg-brand-soft text-brand-deep"
                      : "border-line bg-surface text-ink"
                  } ${selectedPhrase === p.text ? "ring-2 ring-brand bg-brand-soft/60" : ""}`}
                >
                  <b>{p.text}</b>
                  {p.meaning && <span className="text-[12px] font-semibold text-muted">= {p.meaning}</span>}
                  <span className={isSaved ? "text-brand-deep" : "text-brand-deep"}>
                    <SaveIcon saved={isSaved} />
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
