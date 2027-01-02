package com.ielts.speaking.learner.mistake.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MistakeNormalizerTest {

    private final MistakeNormalizer normalizer = new MistakeNormalizer();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void normalizesPronunciationGrammarAndVocabularyFromRealResultShape() throws Exception {
        Map<String, Object> result = fixture();

        List<MistakeCandidate> candidates = normalizer.normalize(result);

        assertEquals(4, candidates.size());
        assertEquals(2, candidates.stream().filter(c -> c.type() == MistakeType.PRONUNCIATION).count());
        assertEquals(1, candidates.stream().filter(c -> c.type() == MistakeType.GRAMMAR).count());
        assertEquals(1, candidates.stream().filter(c -> c.type() == MistakeType.VOCABULARY).count());

        MistakeCandidate think = byKey(candidates, "pronunciation:think");
        assertEquals(MistakeType.PRONUNCIATION, think.type());
        assertEquals("Sửa phát âm “think”", think.title());
        assertEquals(42.0, think.evidence().get("score"));
        assertEquals("/θɪŋk/", think.evidence().get("ipa"));
        assertEquals(Boolean.TRUE, think.evidence().get("priority"));
        assertNotNull(think.explanation());
        assertTrue(think.explanation().contains("/θ/"));

        MistakeCandidate grammar = candidates.stream().filter(c -> c.type() == MistakeType.GRAMMAR).findFirst().orElseThrow();
        assertTrue(grammar.normalizedKey().startsWith("grammar:"));
        assertEquals("I have visited my grandmother last weekend.", grammar.evidence().get("original_sentence"));
        assertEquals("I visited my grandmother last weekend.", grammar.evidence().get("corrected_sentence"));
        assertTrue(grammar.title().startsWith("Sửa ngữ pháp:"));

        MistakeCandidate vocabulary = candidates.stream().filter(c -> c.type() == MistakeType.VOCABULARY).findFirst().orElseThrow();
        assertTrue(vocabulary.normalizedKey().startsWith("vocabulary:"));
        assertEquals("very interesting", vocabulary.evidence().get("original"));
        assertEquals("really rewarding", vocabulary.evidence().get("suggested"));
        assertEquals("Dùng “really rewarding” thay cho “very interesting”", vocabulary.title());
    }

    @Test
    void normalizesDeterministically() throws Exception {
        Map<String, Object> result = fixture();

        List<String> first = normalizer.normalize(result).stream().map(MistakeCandidate::normalizedKey).toList();
        List<String> second = normalizer.normalize(result).stream().map(MistakeCandidate::normalizedKey).toList();

        assertEquals(first, second);
        assertTrue(first.stream().allMatch(key -> key.startsWith("pronunciation:")
                || key.startsWith("grammar:") || key.startsWith("vocabulary:")));
    }

    @Test
    void fallsBackToAcousticWordsWhenPriorityFieldIsMissing() {
        Map<String, Object> pronunciation = new LinkedHashMap<>();
        pronunciation.put("summary", "Cần luyện thêm.");
        Map<String, Object> result = Map.of(
                "grading", Map.of("detailed_feedback", Map.of("pronunciation", pronunciation)),
                "acoustic_details", Map.of("metrics", Map.of("mispronounced_words", List.of(
                        Map.of("word", "think", "ipa", "/θɪŋk/", "score", 42.0)
                )))
        );

        List<MistakeCandidate> candidates = normalizer.normalize(result);

        assertEquals(1, candidates.size());
        MistakeCandidate candidate = candidates.get(0);
        assertEquals(MistakeType.PRONUNCIATION, candidate.type());
        assertEquals("pronunciation:think", candidate.normalizedKey());
        assertEquals(Boolean.FALSE, candidate.evidence().get("priority"));
        assertEquals(42.0, candidate.evidence().get("score"));
        assertTrue(candidate.explanation().contains("42"));
    }

    @Test
    void trustsAnExplicitEmptyPriorityListAndDoesNotInventPronunciationMistakes() {
        Map<String, Object> pronunciation = new LinkedHashMap<>();
        pronunciation.put("priority_words_to_practice", List.of());
        Map<String, Object> result = Map.of(
                "grading", Map.of("detailed_feedback", Map.of("pronunciation", pronunciation)),
                "acoustic_details", Map.of("metrics", Map.of("mispronounced_words", List.of(
                        Map.of("word", "think", "score", 42.0)
                )))
        );

        assertTrue(normalizer.normalize(result).isEmpty());
    }

    @Test
    void deduplicatesTheSamePriorityWordInsideOneResult() {
        Map<String, Object> duplicateA = Map.of("word", "think", "ipa", "/θɪŋk/", "issue", "Bạn đọc thành /sɪŋk/.");
        Map<String, Object> duplicateB = Map.of("word", "Think", "ipa", "/θɪŋk/", "issue", "Bạn đọc thành /sɪŋk/. Hãy luyện /θ/.");
        Map<String, Object> result = Map.of(
                "grading", Map.of("detailed_feedback", Map.of(
                        "pronunciation", Map.of("priority_words_to_practice", List.of(duplicateA, duplicateB))
                ))
        );

        List<MistakeCandidate> candidates = normalizer.normalize(result);

        assertEquals(1, candidates.size());
        assertEquals("pronunciation:think", candidates.get(0).normalizedKey());
        assertTrue(candidates.get(0).explanation().contains("/θ/"));
    }

    @Test
    void handlesMissingStructuredFieldsWithoutInventingMistakes() {
        assertTrue(normalizer.normalize(Map.of()).isEmpty());
        Map<String, Object> result = Map.of(
                "grading", Map.of("detailed_feedback", Map.of(
                        "grammatical_range_accuracy", Map.of("grammar_corrections", List.of(
                                Map.of("original_sentence", "Only an original sentence")
                        )),
                        "lexical_resource", Map.of("upgraded_vocabulary", List.of(
                                Map.of("original", "Only original", "suggested", "Only original")
                        ))
                ))
        );
        assertTrue(normalizer.normalize(result).isEmpty());
    }

    @Test
    void skipsGrammarCorrectionsWhoseNormalizedSentencesAreIdentical() {
        Map<String, Object> result = Map.of(
                "grading", Map.of("detailed_feedback", Map.of(
                        "grammatical_range_accuracy", Map.of("grammar_corrections", List.of(
                                Map.of("original_sentence", "I like music.", "corrected_sentence", "  i   like music. ")
                        ))
                ))
        );

        assertFalse(normalizer.normalize(result).stream().anyMatch(c -> c.type() == MistakeType.GRAMMAR));
    }

    private Map<String, Object> fixture() throws Exception {
        try (InputStream stream = getClass().getResourceAsStream("/fixtures/h2-grading-result.json")) {
            assertNotNull(stream);
            return objectMapper.readValue(stream, new TypeReference<>() {});
        }
    }

    private static MistakeCandidate byKey(List<MistakeCandidate> candidates, String key) {
        List<MistakeCandidate> copy = new ArrayList<>(candidates);
        return copy.stream().filter(c -> c.normalizedKey().equals(key)).findFirst().orElseThrow();
    }
}
