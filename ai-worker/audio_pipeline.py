import os
import re
import json
import difflib
import numpy as np
import whisperx
import onnxruntime as ort
from scipy.special import log_softmax
from huggingface_hub import hf_hub_download
from g2p_en import G2p

_ARPABET_TO_IPA = {
    "AA": "ɑ", "AE": "æ", "AH": "ʌ", "AO": "ɔ", "AW": "aʊ", "AY": "aɪ",
    "B": "b", "CH": "tʃ", "D": "d", "DH": "ð", "EH": "e", "ER": "ɜr",
    "EY": "eɪ", "F": "f", "G": "ɡ", "HH": "h", "IH": "ɪ", "IY": "i",
    "JH": "dʒ", "K": "k", "L": "l", "M": "m", "N": "n", "NG": "ŋ",
    "OW": "oʊ", "OY": "ɔɪ", "P": "p", "R": "r", "S": "s", "SH": "ʃ",
    "T": "t", "TH": "θ", "UH": "ʊ", "UW": "u", "V": "v", "W": "w",
    "Y": "j", "Z": "z", "ZH": "ʒ",
}


def phones_to_ipa(phones: list[str]) -> str:
    """Convert an ARPAbet phone list (with stress digits) into a /IPA/ string.

    ``g2p_en`` returns space tokens between words; render those as word
    boundaries so a phrase stays readable ("/aɪ faɪnd ɪt/") instead of one
    joined string.
    """
    out = []
    for ph in phones:
        if not ph or not ph.strip():
            if out and out[-1] != " ":
                out.append(" ")
            continue
        base = re.sub(r"\d+", "", ph)
        sym = _ARPABET_TO_IPA.get(base)
        if sym:
            out.append(sym)
    body = "".join(out).strip()
    return "/" + body + "/" if body else ""


def _phonemes_to_ipa_list(phones: list[str]) -> list[str]:
    """Convert ARPAbet phones (with stress digits) into individual IPA symbols."""
    out: list[str] = []
    for ph in phones:
        base = re.sub(r"\d+", "", ph)
        sym = _ARPABET_TO_IPA.get(base)
        if sym:
            out.append(sym)
    return out


def _join_ipa(phones: list[str]) -> str:
    """Join IPA symbols into a readable /.../ string (empty when unavailable)."""
    parts = _phonemes_to_ipa_list(phones)
    return "/" + "".join(parts) + "/" if parts else ""


def describe_phoneme_diff(expected_phones: list[str], heard_phones: list[str]) -> str:
    """Build a human-readable Vietnamese description of a pronunciation mismatch.

    The upstream acoustic model emits raw ARPAbet tokens such as
    ``expected: [IH1 Z] -> heard: [unclear]``. That is meaningless to a learner,
    so translate it into plain Vietnamese with IPA symbols instead. When the
    model could not recognise any sound in the clip, say so explicitly rather
    than showing its internal ``unclear`` token.
    """
    expected_ipa = _join_ipa(expected_phones)
    heard_ipa = _join_ipa(heard_phones)

    if not heard_phones:
        if expected_ipa:
            return f"Bạn chưa đọc rõ âm {expected_ipa} — máy không nhận diện được âm nào trong từ này."
        return "Bạn chưa đọc rõ từ này — máy không nhận diện được âm nào."

    expected_parts = _phonemes_to_ipa_list(expected_phones)
    heard_parts = _phonemes_to_ipa_list(heard_phones)

    # Skip stress digits when comparing: the same sound in a different stress
    # position is not a pronunciation error.
    exp_base = [re.sub(r"\d+", "", p) for p in expected_phones]
    heard_base = [re.sub(r"\d+", "", p) for p in heard_phones]

    if exp_base == heard_base:
        return f"Phát âm đúng âm {expected_ipa} nhưng chưa rõ nét — hãy đọc chậm và nhấn rõ từng âm."

    missing = [p for p in expected_parts if p not in heard_parts]
    extra = [p for p in heard_parts if p not in expected_parts]

    if not heard_ipa:
        return f"Bạn chưa đọc rõ âm {expected_ipa} — máy không nhận diện được âm nào trong từ này."

    if extra and not missing:
        return (
            f"Nghe thành {heard_ipa} thay vì {expected_ipa} — "
            "có âm thừa, hãy bỏ âm đó khi đọc."
        )

    if missing and not extra:
        missing_str = ", ".join(missing)
        return (
            f"Nghe thành {heard_ipa} thay vì {expected_ipa} — "
            f"bạn đã lược mất âm {missing_str}."
        )

    replace_pairs = []
    for e, h in zip(expected_parts, heard_parts):
        if e != h:
            replace_pairs.append(f"/{e}/ thành /{h}/")
    if missing and not replace_pairs:
        return (
            f"Nghe thành {heard_ipa} thay vì {expected_ipa} — "
            f"thiếu âm {', '.join(missing)}."
        )
    if replace_pairs:
        return (
            f"Nghe thành {heard_ipa} thay vì {expected_ipa} — "
            f"bạn đọc sai {', '.join(replace_pairs[:2])}."
        )

    return f"Nghe thành {heard_ipa} thay vì {expected_ipa} — hãy luyện lại các âm này."

class IELTSAudioAnalyzer:
    def __init__(
        self,
        whisper_model_name: str = "small.en",
        phoneme_repo_id: str = "vksbhandary/pronunciation-en",
        device: str = "cpu",
        compute_type: str = "int8"
    ):
        self.device = device
        self.compute_type = compute_type

        print(f"[Init] Loading WhisperX ({whisper_model_name})...")
        self.asr_model = whisperx.load_model(
            whisper_model_name, self.device, compute_type=self.compute_type
        )
        self.align_model, self.align_metadata = whisperx.load_align_model(
            language_code="en", device=self.device
        )

        print(f"[Init] Loading ONNX phoneme model ({phoneme_repo_id})...")
        model_path = hf_hub_download(repo_id=phoneme_repo_id, filename="model.int8.onnx")
        vocab_path = hf_hub_download(repo_id=phoneme_repo_id, filename="vocab.json")
        config_path = hf_hub_download(repo_id=phoneme_repo_id, filename="model_config.json")

        with open(vocab_path, "r", encoding="utf-8") as f:
            self.vocab = json.load(f)
        with open(config_path, "r", encoding="utf-8") as f:
            self.config = json.load(f)

        self.id_to_token = {int(v): k for k, v in self.vocab.items()}
        self.ort_session = ort.InferenceSession(
            model_path, providers=["CPUExecutionProvider"]
        )
        self.g2p = G2p()
        print("[Init] System ready!")

    def score_word_audio(self, word_audio: np.ndarray, expected_phones: list[str]):
        """Score a single-word recording and return a per-phoneme breakdown.

        Returns a dict: {score, phoneme_diff, phonemes:[{phone, ipa, score, ok}],
        heard:[...], ipa}. Used by the "practise a word" flow in the UI.
        """
        detail = self._phoneme_details(word_audio, expected_phones)
        scores = [d["score"] for d in detail["phonemes"]]
        if scores:
            mean_s = float(np.mean(scores))
            max_s = float(max(scores))
            word_score = round(0.8 * mean_s + 0.2 * max_s, 1)
            red_count = sum(1 for d in detail["phonemes"] if d["score"] < 50.0)
            # Only call it "needs practice" when at least 2 phonemes are clearly wrong;
            # with <=1 red phoneme the overall score is lifted to at least the "ok" band.
            if red_count < 2:
                word_score = max(word_score, 75.0)
        else:
            word_score = 75.0
        phoneme_diff = describe_phoneme_diff(expected_phones, detail["heard"])
        return {
            "score": word_score,
            "phoneme_diff": phoneme_diff,
            "phonemes": detail["phonemes"],
            "heard": detail["heard"],
            "ipa": phones_to_ipa(expected_phones),
        }

    def _phoneme_details(self, word_audio: np.ndarray, expected_phones: list[str]) -> dict:
        if len(word_audio) < 400 or not expected_phones:
            return {"phonemes": [], "heard": []}

        norm_audio = (word_audio - np.mean(word_audio)) / (np.std(word_audio) + 1e-7)
        input_tensor = norm_audio[np.newaxis, :].astype(np.float32)

        logits = self.ort_session.run(None, {"audio": input_tensor})[0][0]
        log_probs = log_softmax(logits, axis=-1)

        blank_id = self.config.get("ctc_blank_id", 124)
        ignore_ids = {blank_id, 0, 4, 5, 123, 125, 126}

        pred_ids = np.argmax(log_probs, axis=-1)
        heard_phones = []
        prev_id = -1
        for idx in pred_ids:
            if idx != prev_id and idx not in ignore_ids:
                tok = self.id_to_token.get(int(idx), "")
                if tok and not tok.endswith("*"):
                    heard_phones.append(tok)
            prev_id = idx

        phonemes = []
        for phone in expected_phones:
            base_phone = re.sub(r"\d+", "", phone)
            candidate_ids = [
                tid for tok, tid in self.vocab.items()
                if re.sub(r"\d+", "", tok) == base_phone
                and not tok.endswith("*")
                and tok != "<DEL>"
            ]
            if not candidate_ids:
                continue
            max_log_p = np.max(log_probs[:, candidate_ids])
            prob = float(np.exp(max_log_p))
            phone_score = min(100.0, max(0.0, (prob ** 0.45) * 100))
            ipa = _ARPABET_TO_IPA.get(base_phone, base_phone)
            phonemes.append({
                "phone": phone,
                "ipa": ipa,
                "score": round(phone_score, 1),
                # green >= 75, amber 50-74, red < 50 (lenient end-user scale)
                "ok": phone_score >= 75.0,
            })
        return {"phonemes": phonemes, "heard": heard_phones}

    def _score_word_phonemes(self, word_audio: np.ndarray, expected_phones: list[str]) -> tuple[float, str]:
        if len(word_audio) < 400 or not expected_phones:
            return 75.0, ""

        norm_audio = (word_audio - np.mean(word_audio)) / (np.std(word_audio) + 1e-7)
        input_tensor = norm_audio[np.newaxis, :].astype(np.float32)

        logits = self.ort_session.run(None, {"audio": input_tensor})[0][0]
        log_probs = log_softmax(logits, axis=-1)

        blank_id = self.config.get("ctc_blank_id", 124)
        ignore_ids = {blank_id, 0, 4, 5, 123, 125, 126}

        pred_ids = np.argmax(log_probs, axis=-1)
        heard_phones = []
        prev_id = -1
        for idx in pred_ids:
            if idx != prev_id and idx not in ignore_ids:
                tok = self.id_to_token.get(int(idx), "")
                if tok and not tok.endswith("*"):
                    heard_phones.append(tok)
            prev_id = idx

        scores = []
        for phone in expected_phones:
            base_phone = re.sub(r"\d+", "", phone)
            candidate_ids = [
                tid for tok, tid in self.vocab.items()
                if re.sub(r"\d+", "", tok) == base_phone
                and not tok.endswith("*")
                and tok != "<DEL>"
            ]
            if not candidate_ids:
                continue

            max_log_p = np.max(log_probs[:, candidate_ids])
            prob = float(np.exp(max_log_p))
            phone_score = min(100.0, max(0.0, (prob ** 0.45) * 100))
            scores.append(phone_score)

        word_score = round(float(np.mean(scores)), 1) if scores else 75.0
        phoneme_diff = describe_phoneme_diff(expected_phones, heard_phones)

        return word_score, phoneme_diff

    def load_audio_array(self, audio_path: str):
        """Load audio as a 16 kHz mono float array (same loader as process_audio)."""
        return whisperx.load_audio(audio_path)

    def score_word(self, word: str, audio: np.ndarray) -> dict:
        """Score a single-word recording (used by the pronunciation practice modal)."""
        clean_word = re.sub(r"[^a-zA-Z']", "", word)
        expected_phones = [
            p for p in self.g2p(clean_word) if p.strip() and re.match(r"^[A-Z]", p)
        ]
        detail = self.score_word_audio(audio, expected_phones)
        detail["word"] = clean_word
        return detail

    def score_phrase(self, phrase: str, audio: np.ndarray) -> dict:
        """Score a short spoken chunk and return per-word IPA + phoneme detail.

        The ASR/alignment pass supplies word boundaries from the same WhisperX models used by
        grading. Each expected word that is heard clearly is scored with the existing phoneme
        model; missing or differently recognized words are returned as mismatches so the UI can
        mark them red. This is only for short pronunciation practice, not IELTS grading.
        """
        expected_words = [
            part for part in re.findall(r"[A-Za-z']+", phrase or "") if part
        ]
        if not expected_words:
            return {
                "text": phrase or "",
                "transcript": "",
                "word_match_score": 0,
                "matched_words": 0,
                "total_words": 0,
                "words": [],
                "check_type": "phrase",
            }

        asr_result = self.asr_model.transcribe(audio, batch_size=8, language="en")
        aligned = whisperx.align(
            asr_result["segments"], self.align_model, self.align_metadata, audio, self.device
        )
        transcript_parts = []
        heard_words = []
        for seg in aligned["segments"]:
            transcript_parts.append(seg["text"].strip())
            for word_info in seg.get("words", []):
                if "start" not in word_info or "end" not in word_info:
                    continue
                clean = re.sub(r"[^a-zA-Z']", "", word_info["word"].strip())
                if not clean:
                    continue
                heard_words.append({
                    "word": clean,
                    "start": float(word_info["start"]),
                    "end": float(word_info["end"]),
                })

        transcript = " ".join(part for part in transcript_parts if part)
        matcher = difflib.SequenceMatcher(
            None,
            [word.lower() for word in expected_words],
            [item["word"].lower() for item in heard_words],
        )
        mapping = {}
        for block in matcher.get_matching_blocks():
            for offset in range(block.size):
                mapping[block.a + offset] = block.b + offset

        result_words = []
        matched_count = 0
        for expected_index, expected in enumerate(expected_words):
            expected_phones = [
                phone for phone in self.g2p(expected)
                if phone.strip() and re.match(r"^[A-Z]", phone)
            ]
            expected_ipa = phones_to_ipa(expected_phones)
            heard_index = mapping.get(expected_index)
            heard = heard_words[heard_index]["word"] if heard_index is not None else None
            if heard and heard.lower() == expected.lower():
                start_sample = max(0, int((heard_words[heard_index]["start"] - 0.04) * 16000))
                end_sample = min(len(audio), int((heard_words[heard_index]["end"] + 0.04) * 16000))
                detail = self.score_word_audio(audio[start_sample:end_sample], expected_phones)
                heard_phones = detail.get("heard", [])
                result_words.append({
                    "expected": expected,
                    "heard": heard,
                    "matched": True,
                    "expected_ipa": expected_ipa,
                    "heard_ipa": expected_ipa,
                    "phonemes": detail.get("phonemes", []),
                    "heard_phonemes": heard_phones,
                    "phoneme_diff": detail.get("phoneme_diff"),
                    "score": detail.get("score", 0.0),
                })
                matched_count += 1
                continue

            heard_ipa = None
            if heard:
                heard_phones = [
                    phone for phone in self.g2p(heard)
                    if phone.strip() and re.match(r"^[A-Z]", phone)
                ]
                heard_ipa = phones_to_ipa(heard_phones)
            result_words.append({
                "expected": expected,
                "heard": heard,
                "matched": False,
                "expected_ipa": expected_ipa,
                "heard_ipa": heard_ipa,
                "phonemes": [],
                "score": 0.0,
            })

        # The raw phoneme probabilities are low even for correct speech. For a short chunk,
        # flag only the weakest phones relative to the learner's own utterance, so the IPA diff
        # points at the segment to work on rather than painting every phone red.
        all_phones = [phone for word in result_words for phone in word.get("phonemes", [])]
        if all_phones:
            scores = np.array([float(phone.get("score", 0.0)) for phone in all_phones], dtype=np.float32)
            threshold = max(10.0, float(np.mean(scores) - np.std(scores)))
            for phone in all_phones:
                phone["ok"] = float(phone.get("score", 0.0)) >= threshold

        total = len(result_words)
        return {
            "text": phrase,
            "transcript": transcript,
            "word_match_score": round(matched_count / total * 100) if total else 0,
            "matched_words": matched_count,
            "total_words": total,
            "words": result_words,
            "check_type": "phrase",
        }

    def process_audio(self, audio_path: str, ielts_part: str, question: str) -> dict:
        audio = whisperx.load_audio(audio_path)
        duration_seconds = round(len(audio) / 16000.0, 1)

        asr_result = self.asr_model.transcribe(audio, batch_size=8, language="en")
        aligned = whisperx.align(
            asr_result["segments"], self.align_model, self.align_metadata, audio, self.device
        )

        transcript_parts = []
        word_entries = []      # {word, clean, score, phoneme_diff}
        pauses_over_1s = []
        prev_end = None
        total_words = 0

        for seg in aligned["segments"]:
            transcript_parts.append(seg["text"].strip())
            for w_info in seg.get("words", []):
                if "start" not in w_info or "end" not in w_info:
                    continue

                word_text = w_info["word"].strip()
                start_t = float(w_info["start"])
                end_t = float(w_info["end"])
                total_words += 1

                if prev_end is not None:
                    gap = round(start_t - prev_end, 2)
                    if gap >= 1.0:
                        pauses_over_1s.append(gap)
                prev_end = end_t

                start_sample = max(0, int((start_t - 0.04) * 16000))
                end_sample = min(len(audio), int((end_t + 0.04) * 16000))
                word_slice = audio[start_sample:end_sample]

                clean_word = re.sub(r"[^a-zA-Z']", "", word_text)
                expected_phones = [
                    p for p in self.g2p(clean_word) if p.strip() and re.match(r"^[A-Z]", p)
                ]

                score, phoneme_diff = self._score_word_phonemes(word_slice, expected_phones)
                word_entries.append({
                    "word": clean_word,
                    "score": score,
                    "detected_phonemes": phoneme_diff,
                    "ipa": phones_to_ipa(expected_phones),
                })

        wpm = round((total_words / duration_seconds) * 60) if duration_seconds > 0 else 0
        longest_pause = max(pauses_over_1s) if pauses_over_1s else 0.0

        # --- Score calibration -------------------------------------------------
        # The raw phoneme model gives low absolute probabilities for nearly every
        # word (typical raw scores ~5-45), so an absolute "< 65" cut-off flags almost
        # every word. Instead, normalise word scores relative to the utterance so a
        # normal word scores ~70-90 and only words clearly worse than the speaker's
        # own baseline fall below the flagging threshold.
        if word_entries:
            raw = np.array([w["score"] for w in word_entries], dtype=np.float32)
            median = float(np.median(raw))
            spread = float(np.std(raw)) or 1.0
            calibrated = 78.0 + (raw - median) / spread * 12.0
            calibrated = np.clip(calibrated, 5.0, 100.0)
            for w, c in zip(word_entries, calibrated):
                w["score"] = round(float(c), 1)
            avg_pron_score = round(float(np.mean(calibrated)), 1)
        else:
            avg_pron_score = 0.0

        mispronounced_words = [
            w for w in word_entries if w["score"] < 65.0 and len(w["word"]) > 1
        ]
        mispronounced_words.sort(key=lambda x: x["score"])
        top_mispronounced = mispronounced_words[:15]

        return {
            "ielts_part": ielts_part,
            "question": question,
            "audio_metrics": {
                "duration_seconds": duration_seconds,
                "wpm": wpm,
                "total_pauses_over_1s": len(pauses_over_1s),
                "longest_pause_seconds": longest_pause,
                "average_pronunciation_score": avg_pron_score,
                "mispronounced_words": top_mispronounced
            },
            "transcript": " ".join(transcript_parts)
        }
