package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeIngestion;
import com.ielts.speaking.learner.mistake.entity.MistakeOccurrence;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeOccurrenceRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeIngestionRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MistakeIngestionServiceTest {

    private MistakeNormalizer normalizer;
    private MistakeRepository mistakeRepository;
    private MistakeOccurrenceRepository occurrenceRepository;
    private MistakeIngestionRepository ingestionRepository;
    private MistakeIngestionService service;
    private final UUID userId = UUID.randomUUID();
    private final UUID submissionId = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        normalizer = Mockito.mock(MistakeNormalizer.class);
        mistakeRepository = Mockito.mock(MistakeRepository.class);
        occurrenceRepository = Mockito.mock(MistakeOccurrenceRepository.class);
        ingestionRepository = Mockito.mock(MistakeIngestionRepository.class);
        service = new MistakeIngestionService(normalizer, mistakeRepository, occurrenceRepository, ingestionRepository);
        when(ingestionRepository.save(any(MistakeIngestion.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createsAMistakeAndOneOccurrenceForANewCandidate() {
        MistakeCandidate candidate = candidate();
        when(normalizer.normalize(any())).thenReturn(List.of(candidate));
        when(mistakeRepository.findByUserIdAndNormalizedKey(userId, candidate.normalizedKey()))
                .thenReturn(Optional.empty());
        when(mistakeRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        Instant attemptAt = Instant.parse("2027-01-02T03:00:00Z");
        service.ingestResult(userId, submissionId, "Part 1", "What do you do in your free time?", Map.of(), attemptAt);

        ArgumentCaptor<Mistake> mistakeCaptor = ArgumentCaptor.forClass(Mistake.class);
        verify(mistakeRepository).save(mistakeCaptor.capture());
        Mistake mistake = mistakeCaptor.getValue();
        assertEquals(userId, mistake.getUserId());
        assertEquals(MistakeType.PRONUNCIATION, mistake.getType());
        assertEquals(candidate.normalizedKey(), mistake.getNormalizedKey());
        assertEquals(candidate.title(), mistake.getTitle());
        assertEquals(1, mistake.getOccurrences());
        assertEquals(MistakeStatus.OPEN, mistake.getStatus());
        assertEquals(submissionId, mistake.getSourceSubmissionId());
        assertEquals("Part 1", mistake.getSourcePart());
        assertEquals("What do you do in your free time?", mistake.getSourceQuestion());
        assertEquals(candidate.evidence(), mistake.getEvidence());
        assertEquals(attemptAt, mistake.getFirstSeenAt());
        assertEquals(attemptAt, mistake.getLastSeenAt());

        ArgumentCaptor<MistakeOccurrence> occurrenceCaptor = ArgumentCaptor.forClass(MistakeOccurrence.class);
        verify(occurrenceRepository).save(occurrenceCaptor.capture());
        assertEquals(mistake.getId(), occurrenceCaptor.getValue().getMistakeId());
        assertEquals(submissionId, occurrenceCaptor.getValue().getSubmissionId());
        assertEquals(attemptAt, occurrenceCaptor.getValue().getSeenAt());
    }

    @Test
    void reprocessingTheSameSubmissionDoesNotCreateDuplicateOccurrences() {
        Mistake existing = existing(MistakeStatus.OPEN, 1, Instant.parse("2027-01-01T00:00:00Z"));
        when(normalizer.normalize(any())).thenReturn(List.of(candidate()));
        when(mistakeRepository.findByUserIdAndNormalizedKey(userId, candidate().normalizedKey()))
                .thenReturn(Optional.of(existing));
        when(occurrenceRepository.existsByMistakeIdAndSubmissionId(existing.getId(), submissionId)).thenReturn(true);

        service.ingestResult(userId, submissionId, "Part 1", "Question", Map.of(), Instant.parse("2027-01-02T00:00:00Z"));

        verify(mistakeRepository, never()).save(any());
        verify(occurrenceRepository, never()).save(any());
        assertEquals(1, existing.getOccurrences());
        assertEquals(MistakeStatus.OPEN, existing.getStatus());
    }

    @Test
    void aNewSubmissionIncrementsOccurrencesAndReopensAResolvedMistake() {
        Mistake existing = existing(MistakeStatus.RESOLVED, 2, Instant.parse("2027-01-01T00:00:00Z"));
        existing.setResolvedAt(Instant.parse("2027-01-01T01:00:00Z"));
        UUID newSubmission = UUID.randomUUID();
        Instant seenAt = Instant.parse("2027-01-02T00:00:00Z");
        when(normalizer.normalize(any())).thenReturn(List.of(candidate()));
        when(mistakeRepository.findByUserIdAndNormalizedKey(userId, candidate().normalizedKey()))
                .thenReturn(Optional.of(existing));
        when(occurrenceRepository.existsByMistakeIdAndSubmissionId(existing.getId(), newSubmission)).thenReturn(false);

        service.ingestResult(userId, newSubmission, "Part 1", "Updated question", Map.of(), seenAt);

        verify(occurrenceRepository).save(any(MistakeOccurrence.class));
        verify(mistakeRepository).save(eq(existing));
        assertEquals(3, existing.getOccurrences());
        assertEquals(MistakeStatus.OPEN, existing.getStatus());
        assertNull(existing.getResolvedAt());
        assertEquals(newSubmission, existing.getSourceSubmissionId());
        assertEquals("Updated question", existing.getSourceQuestion());
        assertEquals(seenAt, existing.getLastSeenAt());
        assertEquals(Instant.parse("2026-12-31T00:00:00Z"), existing.getFirstSeenAt());
    }

    @Test
    void ignoredMistakesStayIgnoredWhenTheyRecur() {
        Mistake existing = existing(MistakeStatus.IGNORED, 1, Instant.parse("2027-01-01T00:00:00Z"));
        UUID newSubmission = UUID.randomUUID();
        when(normalizer.normalize(any())).thenReturn(List.of(candidate()));
        when(mistakeRepository.findByUserIdAndNormalizedKey(userId, candidate().normalizedKey()))
                .thenReturn(Optional.of(existing));
        when(occurrenceRepository.existsByMistakeIdAndSubmissionId(existing.getId(), newSubmission)).thenReturn(false);

        service.ingestResult(userId, newSubmission, "Part 1", "Question", Map.of(), Instant.parse("2027-01-02T00:00:00Z"));

        assertEquals(MistakeStatus.IGNORED, existing.getStatus());
        assertEquals(2, existing.getOccurrences());
        verify(mistakeRepository).save(existing);
    }

    @Test
    void anOlderAttemptDoesNotReplaceTheLatestSourceContext() {
        Mistake existing = existing(MistakeStatus.OPEN, 1, Instant.parse("2027-01-02T00:00:00Z"));
        existing.setSourceQuestion("Newest question");
        UUID olderSubmission = UUID.randomUUID();
        when(normalizer.normalize(any())).thenReturn(List.of(candidate()));
        when(mistakeRepository.findByUserIdAndNormalizedKey(userId, candidate().normalizedKey()))
                .thenReturn(Optional.of(existing));
        when(occurrenceRepository.existsByMistakeIdAndSubmissionId(existing.getId(), olderSubmission)).thenReturn(false);

        service.ingestResult(userId, olderSubmission, "Part 1", "Older question", Map.of(), Instant.parse("2027-01-01T00:00:00Z"));

        assertEquals(2, existing.getOccurrences());
        assertEquals("Newest question", existing.getSourceQuestion());
        assertEquals(Instant.parse("2027-01-02T00:00:00Z"), existing.getLastSeenAt());
        assertEquals(Instant.parse("2026-12-31T00:00:00Z"), existing.getFirstSeenAt());
    }

    @Test
    void noCandidatesMarksTheSubmissionProcessedWithoutMistakeWrites() {
        when(normalizer.normalize(any())).thenReturn(List.of());

        service.ingestResult(userId, submissionId, "Part 1", "Question", Map.of(), Instant.now());

        verify(mistakeRepository, never()).save(any());
        verify(occurrenceRepository, never()).save(any());
        ArgumentCaptor<MistakeIngestion> marker = ArgumentCaptor.forClass(MistakeIngestion.class);
        verify(ingestionRepository).save(marker.capture());
        assertEquals(submissionId, marker.getValue().getSubmissionId());
        assertEquals(userId, marker.getValue().getUserId());
    }

    @Test
    void anAlreadyProcessedSubmissionIsSkippedWithoutNormalizingAgain() {
        when(ingestionRepository.existsBySubmissionId(submissionId)).thenReturn(true);

        service.ingestResult(userId, submissionId, "Part 1", "Question", Map.of(), Instant.now());

        verify(normalizer, never()).normalize(any());
        verify(mistakeRepository, never()).save(any());
        verify(ingestionRepository, never()).save(any());
        assertTrue(true);
    }

    private static Mistake existing(MistakeStatus status, int occurrences, Instant lastSeen) {
        Mistake mistake = new Mistake();
        mistake.setId(UUID.randomUUID());
        mistake.setUserId(UUID.randomUUID());
        mistake.setType(MistakeType.PRONUNCIATION);
        mistake.setNormalizedKey(candidate().normalizedKey());
        mistake.setTitle(candidate().title());
        mistake.setExplanation(candidate().explanation());
        mistake.setSourceSubmissionId(UUID.randomUUID());
        mistake.setSourceQuestion("Question");
        mistake.setSourcePart("Part 1");
        mistake.setEvidence(candidate().evidence());
        mistake.setOccurrences(occurrences);
        mistake.setStatus(status);
        mistake.setFirstSeenAt(Instant.parse("2026-12-31T00:00:00Z"));
        mistake.setLastSeenAt(lastSeen);
        mistake.setCreatedAt(Instant.parse("2026-12-31T00:00:00Z"));
        mistake.setUpdatedAt(Instant.parse("2026-12-31T00:00:00Z"));
        return mistake;
    }

    private static MistakeCandidate candidate() {
        return new MistakeCandidate(
                MistakeType.PRONUNCIATION,
                "pronunciation:think",
                "Sửa phát âm “think”",
                "Bạn đọc thành /sɪŋk/. Hãy luyện /θ/.",
                Map.of("word", "think", "ipa", "/θɪŋk/", "score", 42.0, "priority", true));
    }
}
