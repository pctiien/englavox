package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.entity.MistakeType;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Normalizes mistakes from the structured grading result contract. This class does not call an
 * LLM, does not inspect free-form feedback prose and never changes the result or its scores.
 */
@Component
public class MistakeNormalizer {

    public List<MistakeCandidate> normalize(Map<?, ?> result) {
        if (result == null) return List.of();
        Map<?, ?> grading = asMap(result.get("grading"));
        if (grading.isEmpty()) return List.of();
        Map<?, ?> feedback = asMap(grading.get("detailed_feedback"));
        Map<?, ?> acoustic = asMap(result.get("acoustic_details"));
        Map<?, ?> metrics = asMap(acoustic.get("metrics"));

        LinkedHashMap<String, MistakeCandidate> candidates = new LinkedHashMap<>();
        collectPronunciation(feedback, metrics, candidates);
        collectGrammar(feedback, candidates);
        collectVocabulary(feedback, candidates);
        return List.copyOf(candidates.values());
    }

    private void collectPronunciation(
            Map<?, ?> feedback,
            Map<?, ?> metrics,
            LinkedHashMap<String, MistakeCandidate> candidates
    ) {
        Map<?, ?> pronunciation = asMap(feedback.get("pronunciation"));
        List<Map<?, ?>> priorityWords = asMapList(pronunciation.get("priority_words_to_practice"));
        Map<String, Double> acousticScores = new HashMap<>();
        Map<String, String> acousticIpa = new HashMap<>();
        Map<String, String> acousticIssues = new HashMap<>();
        for (Map<?, ?> word : asMapList(metrics.get("mispronounced_words"))) {
            String normalizedWord = normalizeWord(text(word.get("word")));
            if (normalizedWord.isEmpty()) continue;
            Double score = number(word.get("score"));
            if (score != null) {
                acousticScores.merge(normalizedWord, score, Math::min);
            }
            String ipa = text(word.get("ipa"));
            if (ipa != null) acousticIpa.putIfAbsent(normalizedWord, ipa);
            String detected = text(word.get("detected_phonemes"));
            if (detected != null) acousticIssues.putIfAbsent(normalizedWord, detected);
        }

        boolean hasPriorityField = pronunciation.containsKey("priority_words_to_practice")
                && pronunciation.get("priority_words_to_practice") instanceof List<?>;
        if (hasPriorityField) {
            for (Map<?, ?> word : priorityWords) {
                addPronunciation(
                        text(word.get("word")),
                        text(word.get("ipa")),
                        number(word.get("score")),
                        text(word.get("issue")),
                        true,
                        acousticScores,
                        acousticIpa,
                        candidates);
            }
            return;
        }

        // Missing/renamed priority field: fall back to the structured acoustic word list.
        for (String normalizedWord : acousticScores.keySet()) {
            addPronunciationByKey(
                    normalizedWord,
                    acousticIpa.get(normalizedWord),
                    acousticScores.get(normalizedWord),
                    acousticIssues.get(normalizedWord),
                    false,
                    candidates);
        }
    }

    private void addPronunciation(
            String rawWord,
            String rawIpa,
            Double rawScore,
            String issue,
            boolean priority,
            Map<String, Double> acousticScores,
            Map<String, String> acousticIpa,
            LinkedHashMap<String, MistakeCandidate> candidates
    ) {
        String normalizedWord = normalizeWord(rawWord);
        if (normalizedWord.isEmpty()) return;
        String ipa = nonBlank(rawIpa) ? rawIpa : acousticIpa.get(normalizedWord);
        Double score = rawScore != null ? rawScore : acousticScores.get(normalizedWord);
        Map<String, Object> evidence = new LinkedHashMap<>();
        evidence.put("word", rawWord.trim());
        if (ipa != null) evidence.put("ipa", ipa);
        if (score != null) evidence.put("score", score);
        evidence.put("priority", priority);
        if (issue != null) evidence.put("issue", issue);
        String explanation = issue != null
                ? issue
                : score != null
                ? "Từ này được chấm " + formatScore(score) + "/100 về phát âm. Hãy nghe lại và luyện đọc rõ từ này trong câu trả lời."
                : "Từ này nằm trong nhóm cần luyện phát âm. Hãy nghe lại và luyện đọc rõ từ này trong câu trả lời.";
        put(candidates, new MistakeCandidate(
                MistakeType.PRONUNCIATION,
                "pronunciation:" + normalizedWord,
                "Sửa phát âm “" + shorten(rawWord.trim(), 60) + "”",
                explanation,
                evidence));
    }

    private void addPronunciationByKey(
            String normalizedWord,
            String ipa,
            Double score,
            String detected,
            boolean priority,
            LinkedHashMap<String, MistakeCandidate> candidates
    ) {
        Map<String, Object> evidence = new LinkedHashMap<>();
        evidence.put("word", normalizedWord);
        if (ipa != null) evidence.put("ipa", ipa);
        if (score != null) evidence.put("score", score);
        evidence.put("priority", priority);
        if (detected != null) evidence.put("acoustic_detail", detected);
        String explanation = score != null
                ? "Từ này được chấm " + formatScore(score) + "/100 về phát âm. Hãy nghe lại và luyện đọc rõ từ này trong câu trả lời."
                : "Từ này được xác định là cần luyện phát âm. Hãy nghe lại và luyện đọc rõ từ này trong câu trả lời.";
        put(candidates, new MistakeCandidate(
                MistakeType.PRONUNCIATION,
                "pronunciation:" + normalizedWord,
                "Sửa phát âm “" + shorten(normalizedWord, 60) + "”",
                explanation,
                evidence));
    }

    private void collectGrammar(Map<?, ?> feedback, LinkedHashMap<String, MistakeCandidate> candidates) {
        Map<?, ?> grammar = asMap(feedback.get("grammatical_range_accuracy"));
        for (Map<?, ?> correction : asMapList(grammar.get("grammar_corrections"))) {
            String original = text(correction.get("original_sentence"));
            String corrected = text(correction.get("corrected_sentence"));
            if (original == null || corrected == null) continue;
            if (canonical(original).equals(canonical(corrected))) continue;
            String explanation = text(correction.get("explanation"));
            Map<String, Object> evidence = new LinkedHashMap<>();
            evidence.put("original_sentence", original);
            evidence.put("corrected_sentence", corrected);
            if (explanation != null) evidence.put("explanation", explanation);
            String key = "grammar:" + sha256(canonical(original) + "->" + canonical(corrected));
            put(candidates, new MistakeCandidate(
                    MistakeType.GRAMMAR,
                    key,
                    "Sửa ngữ pháp: “" + shorten(original, 72) + "”",
                    explanation,
                    evidence));
        }
    }

    private void collectVocabulary(Map<?, ?> feedback, LinkedHashMap<String, MistakeCandidate> candidates) {
        Map<?, ?> lexical = asMap(feedback.get("lexical_resource"));
        for (Map<?, ?> upgrade : asMapList(lexical.get("upgraded_vocabulary"))) {
            String original = text(upgrade.get("original"));
            String suggested = text(upgrade.get("suggested"));
            if (original == null || suggested == null) continue;
            if (canonical(original).equals(canonical(suggested))) continue;
            String explanation = text(upgrade.get("context_explanation"));
            Map<String, Object> evidence = new LinkedHashMap<>();
            evidence.put("original", original);
            evidence.put("suggested", suggested);
            if (explanation != null) evidence.put("explanation", explanation);
            String key = "vocabulary:" + sha256(canonical(original) + "->" + canonical(suggested));
            put(candidates, new MistakeCandidate(
                    MistakeType.VOCABULARY,
                    key,
                    "Dùng “" + shorten(suggested, 60) + "” thay cho “" + shorten(original, 45) + "”",
                    explanation,
                    evidence));
        }
    }

    private static void put(LinkedHashMap<String, MistakeCandidate> candidates, MistakeCandidate candidate) {
        candidates.merge(candidate.normalizedKey(), candidate, (existing, incoming) -> {
            String existingExplanation = existing.explanation() == null ? "" : existing.explanation();
            String incomingExplanation = incoming.explanation() == null ? "" : incoming.explanation();
            if (incomingExplanation.length() > existingExplanation.length()) return incoming;
            if (incoming.evidence().size() > existing.evidence().size()) return incoming;
            return existing;
        });
    }

    private static Map<?, ?> asMap(Object value) {
        if (value instanceof Map<?, ?> map) return map;
        return Map.of();
    }

    private static List<Map<?, ?>> asMapList(Object value) {
        if (!(value instanceof List<?> list)) return List.of();
        List<Map<?, ?>> out = new ArrayList<>();
        for (Object item : list) {
            if (item instanceof Map<?, ?> map) out.add(map);
        }
        return out;
    }

    private static String text(Object value) {
        if (!(value instanceof String string)) return null;
        String trimmed = string.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static Double number(Object value) {
        if (value instanceof Number number) return number.doubleValue();
        if (value instanceof String string) {
            try {
                return Double.parseDouble(string.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static boolean nonBlank(String value) {
        return value != null && !value.isBlank();
    }

    private static String normalizeWord(String value) {
        if (value == null) return "";
        return normalizeText(value).replaceAll("[^\\p{L}']", "");
    }

    private static String canonical(String value) {
        return value == null ? "" : normalizeText(value);
    }

    private static String normalizeText(String value) {
        return Normalizer.normalize(value, Normalizer.Form.NFKC)
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ")
                .trim();
    }

    private static String formatScore(double score) {
        return score == Math.rint(score) ? String.valueOf((int) score) : String.valueOf(score);
    }

    private static String shorten(String value, int max) {
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max - 1).trim() + "…";
    }

    private static String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable.", exception);
        }
    }
}
