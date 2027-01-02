package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.dto.OneFixResponse;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeOccurrence;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeOccurrenceRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyIterable;
import static org.mockito.Mockito.when;

class OneFixServiceTest {

    private MistakeOccurrenceRepository occurrenceRepository;
    private MistakeRepository mistakeRepository;
    private OneFixService service;
    private final UUID userId = UUID.randomUUID();
    private final UUID sourceJobId = UUID.randomUUID();
    private static final Instant SEEN = Instant.parse("2027-01-02T03:00:00Z");

    @BeforeEach
    void setUp() {
        occurrenceRepository = Mockito.mock(MistakeOccurrenceRepository.class);
        mistakeRepository = Mockito.mock(MistakeRepository.class);
        service = new OneFixService(occurrenceRepository, mistakeRepository);
    }

    @Test
    void choosesTheMostRecurringOpenMistakeBeforeOtherSeverityRules() {
        Mistake pronunciation = mistake(userId, MistakeType.PRONUNCIATION, "pronunciation:think", 1,
                Map.of("word", "think", "ipa", "/θɪŋk/", "score", 42.0, "priority", true), MistakeStatus.OPEN);
        Mistake grammar = mistake(userId, MistakeType.GRAMMAR, "grammar:abc", 2,
                Map.of("original_sentence", "I have visited my grandmother last weekend.",
                        "corrected_sentence", "I visited my grandmother last weekend."), MistakeStatus.OPEN);
        when(occurrenceRepository.findBySubmissionId(sourceJobId)).thenReturn(List.of(occ(pronunciation), occ(grammar)));
        when(mistakeRepository.findAllById(anyIterable())).thenReturn(List.of(pronunciation, grammar));

        OneFixResponse response = service.recommend(userId, sourceJobId);

        assertTrue(response.has_fix());
        assertEquals(grammar.getId(), response.mistake_id());
        assertEquals("grammar", response.type());
        assertEquals(2, response.occurrences());
        assertTrue(response.why().contains("lặp lại ở 2 lần luyện"));
        assertEquals(sourceJobId, response.source_job_id());
        assertNotNull(response.evidence());
    }

    @Test
    void prefersAPriorityPronunciationWhenRecurrenceTies() {
        Mistake pronunciation = mistake(userId, MistakeType.PRONUNCIATION, "pronunciation:think", 1,
                Map.of("word", "think", "ipa", "/θɪŋk/", "score", 42.0, "priority", true), MistakeStatus.OPEN);
        Mistake grammar = mistake(userId, MistakeType.GRAMMAR, "grammar:abc", 1,
                Map.of("original_sentence", "I have visited.", "corrected_sentence", "I visited."), MistakeStatus.OPEN);
        when(occurrenceRepository.findBySubmissionId(sourceJobId)).thenReturn(List.of(occ(pronunciation), occ(grammar)));
        when(mistakeRepository.findAllById(anyIterable())).thenReturn(List.of(pronunciation, grammar));

        OneFixResponse response = service.recommend(userId, sourceJobId);

        assertEquals(pronunciation.getId(), response.mistake_id());
        assertEquals("pronunciation", response.type());
        assertTrue(response.why().contains("42/100"));
        assertTrue(response.why().contains("Sửa âm này"));
    }

    @Test
    void usesTheLowerPronunciationScoreWhenEverythingElseTies() {
        Mistake higher = mistake(userId, MistakeType.PRONUNCIATION, "pronunciation:can", 1,
                Map.of("word", "can", "score", 63.6, "priority", true), MistakeStatus.OPEN);
        Mistake lower = mistake(userId, MistakeType.PRONUNCIATION, "pronunciation:think", 1,
                Map.of("word", "think", "score", 42.0, "priority", true), MistakeStatus.OPEN);
        when(occurrenceRepository.findBySubmissionId(sourceJobId)).thenReturn(List.of(occ(higher), occ(lower)));
        when(mistakeRepository.findAllById(anyIterable())).thenReturn(List.of(higher, lower));

        assertEquals(lower.getId(), service.recommend(userId, sourceJobId).mistake_id());
    }

    @Test
    void usesTheNormalizedKeyAsTheFinalDeterministicTieBreak() {
        Mistake first = mistake(userId, MistakeType.VOCABULARY, "vocabulary:a", 1,
                Map.of("original", "very interesting", "suggested", "really rewarding"), MistakeStatus.OPEN);
        Mistake second = mistake(userId, MistakeType.VOCABULARY, "vocabulary:b", 1,
                Map.of("original", "learn things", "suggested", "pick up skills"), MistakeStatus.OPEN);
        when(occurrenceRepository.findBySubmissionId(sourceJobId)).thenReturn(List.of(occ(second), occ(first)));
        when(mistakeRepository.findAllById(anyIterable())).thenReturn(List.of(second, first));

        assertEquals(first.getId(), service.recommend(userId, sourceJobId).mistake_id());
    }

    @Test
    void ignoresResolvedIgnoredAndOtherUsersMistakes() {
        Mistake resolved = mistake(userId, MistakeType.PRONUNCIATION, "pronunciation:resolved", 3,
                Map.of("word", "resolved"), MistakeStatus.RESOLVED);
        Mistake ignored = mistake(userId, MistakeType.GRAMMAR, "grammar:ignored", 3,
                Map.of("original_sentence", "a", "corrected_sentence", "b"), MistakeStatus.IGNORED);
        Mistake otherUser = mistake(UUID.randomUUID(), MistakeType.PRONUNCIATION, "pronunciation:other", 5,
                Map.of("word", "other"), MistakeStatus.OPEN);
        when(occurrenceRepository.findBySubmissionId(sourceJobId))
                .thenReturn(List.of(occ(resolved), occ(ignored), occ(otherUser)));
        when(mistakeRepository.findAllById(anyIterable())).thenReturn(List.of(resolved, ignored, otherUser));

        OneFixResponse response = service.recommend(userId, sourceJobId);

        assertFalse(response.has_fix());
        assertEquals(0, response.occurrences());
        assertEquals(Map.of(), response.evidence());
    }

    @Test
    void returnsAnExplicitNoFixStateWhenTheSourceHasNoMistakeOccurrences() {
        when(occurrenceRepository.findBySubmissionId(sourceJobId)).thenReturn(List.of());

        OneFixResponse response = service.recommend(userId, sourceJobId);

        assertFalse(response.has_fix());
        assertEquals(sourceJobId, response.source_job_id());
        assertEquals(0, response.occurrences());
        assertTrue(response.evidence().isEmpty());
    }

    @Test
    void buildsAVocabularyWhyFromStructuredEvidenceAndRecurrence() {
        Mistake vocabulary = mistake(userId, MistakeType.VOCABULARY, "vocabulary:a", 2,
                Map.of("original", "very interesting", "suggested", "really rewarding"), MistakeStatus.OPEN);
        when(occurrenceRepository.findBySubmissionId(sourceJobId)).thenReturn(List.of(occ(vocabulary)));
        when(mistakeRepository.findAllById(anyIterable())).thenReturn(List.of(vocabulary));

        OneFixResponse response = service.recommend(userId, sourceJobId);

        assertTrue(response.has_fix());
        assertTrue(response.why().contains("very interesting"));
        assertTrue(response.why().contains("really rewarding"));
        assertTrue(response.why().contains("lặp lại ở 2 lần luyện"));
    }

    private MistakeOccurrence occ(Mistake mistake) {
        MistakeOccurrence occurrence = new MistakeOccurrence();
        occurrence.setMistakeId(mistake.getId());
        occurrence.setSubmissionId(sourceJobId);
        occurrence.setSeenAt(SEEN);
        return occurrence;
    }

    private static Mistake mistake(
            UUID owner,
            MistakeType type,
            String key,
            int occurrences,
            Map<String, Object> evidence,
            MistakeStatus status
    ) {
        Mistake mistake = new Mistake();
        mistake.setId(UUID.randomUUID());
        mistake.setUserId(owner);
        mistake.setType(type);
        mistake.setNormalizedKey(key);
        mistake.setTitle("Title " + key);
        mistake.setExplanation("Explanation");
        mistake.setSourceSubmissionId(UUID.randomUUID());
        mistake.setSourceQuestion("What do you do in your free time?");
        mistake.setSourcePart("Part 1");
        mistake.setEvidence(new java.util.LinkedHashMap<>(evidence));
        mistake.setOccurrences(occurrences);
        mistake.setStatus(status);
        mistake.setFirstSeenAt(SEEN);
        mistake.setLastSeenAt(SEEN);
        mistake.setCreatedAt(SEEN);
        mistake.setUpdatedAt(SEEN);
        return mistake;
    }
}
