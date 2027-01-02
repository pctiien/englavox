package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeIngestion;
import com.ielts.speaking.learner.mistake.entity.MistakeOccurrence;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.repository.MistakeIngestionRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeOccurrenceRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Persists normalized mistakes from a completed grading result. A separate transaction keeps a
 * normalization/storage problem from affecting the already persisted grading result.
 */
@Service
public class MistakeIngestionService {

    private final MistakeNormalizer normalizer;
    private final MistakeRepository mistakeRepository;
    private final MistakeOccurrenceRepository occurrenceRepository;
    private final MistakeIngestionRepository ingestionRepository;

    public MistakeIngestionService(
            MistakeNormalizer normalizer,
            MistakeRepository mistakeRepository,
            MistakeOccurrenceRepository occurrenceRepository,
            MistakeIngestionRepository ingestionRepository
    ) {
        this.normalizer = normalizer;
        this.mistakeRepository = mistakeRepository;
        this.occurrenceRepository = occurrenceRepository;
        this.ingestionRepository = ingestionRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void ingestResult(
            UUID userId,
            UUID submissionId,
            String sourcePart,
            String sourceQuestion,
            Map<?, ?> result,
            Instant attemptAt
    ) {
        if (userId == null || submissionId == null || result == null) return;
        if (ingestionRepository.existsBySubmissionId(submissionId)) return;
        List<MistakeCandidate> candidates = normalizer.normalize(result);
        if (candidates.isEmpty()) {
            markProcessed(userId, submissionId);
            return;
        }

        Instant now = Instant.now();
        Instant seenAt = attemptAt == null ? now : attemptAt;
        String safePart = sourcePart == null ? "" : sourcePart;
        String safeQuestion = sourceQuestion == null ? "" : sourceQuestion;

        for (MistakeCandidate candidate : candidates) {
            Mistake mistake = mistakeRepository
                    .findByUserIdAndNormalizedKey(userId, candidate.normalizedKey())
                    .orElse(null);
            if (mistake == null) {
                mistake = createMistake(userId, submissionId, safePart, safeQuestion, candidate, seenAt, now);
                Mistake saved = mistakeRepository.save(mistake);
                occurrenceRepository.save(occurrence(saved.getId(), submissionId, seenAt));
                continue;
            }

            if (occurrenceRepository.existsByMistakeIdAndSubmissionId(mistake.getId(), submissionId)) {
                // The same result was already ingested. Reprocessing must not increase occurrences.
                continue;
            }

            occurrenceRepository.save(occurrence(mistake.getId(), submissionId, seenAt));
            applyOccurrence(mistake, submissionId, safePart, safeQuestion, candidate, seenAt, now);
            mistakeRepository.save(mistake);
        }
        markProcessed(userId, submissionId);
    }

    private void markProcessed(UUID userId, UUID submissionId) {
        MistakeIngestion marker = new MistakeIngestion();
        marker.setSubmissionId(submissionId);
        marker.setUserId(userId);
        marker.setIngestedAt(Instant.now());
        ingestionRepository.save(marker);
    }

    private static Mistake createMistake(
            UUID userId,
            UUID submissionId,
            String sourcePart,
            String sourceQuestion,
            MistakeCandidate candidate,
            Instant seenAt,
            Instant now
    ) {
        Mistake mistake = new Mistake();
        mistake.setId(UUID.randomUUID());
        mistake.setUserId(userId);
        mistake.setType(candidate.type());
        mistake.setNormalizedKey(candidate.normalizedKey());
        mistake.setTitle(candidate.title());
        mistake.setExplanation(candidate.explanation());
        mistake.setSourceSubmissionId(submissionId);
        mistake.setSourceQuestion(sourceQuestion);
        mistake.setSourcePart(sourcePart);
        mistake.setEvidence(candidate.evidence());
        mistake.setOccurrences(1);
        mistake.setStatus(MistakeStatus.OPEN);
        mistake.setFirstSeenAt(seenAt);
        mistake.setLastSeenAt(seenAt);
        mistake.setCreatedAt(now);
        mistake.setUpdatedAt(now);
        return mistake;
    }

    private static void applyOccurrence(
            Mistake mistake,
            UUID submissionId,
            String sourcePart,
            String sourceQuestion,
            MistakeCandidate candidate,
            Instant seenAt,
            Instant now
    ) {
        mistake.setOccurrences((mistake.getOccurrences() == null ? 0 : mistake.getOccurrences()) + 1);
        if (mistake.getFirstSeenAt() == null || seenAt.isBefore(mistake.getFirstSeenAt())) {
            mistake.setFirstSeenAt(seenAt);
        }
        boolean isLatest = mistake.getLastSeenAt() == null || !seenAt.isBefore(mistake.getLastSeenAt());
        if (isLatest) {
            mistake.setLastSeenAt(seenAt);
            mistake.setSourceSubmissionId(submissionId);
            mistake.setSourcePart(sourcePart);
            mistake.setSourceQuestion(sourceQuestion);
            mistake.setTitle(candidate.title());
            mistake.setExplanation(candidate.explanation());
            mistake.setEvidence(candidate.evidence());
        }
        if (mistake.getStatus() == MistakeStatus.RESOLVED) {
            mistake.setStatus(MistakeStatus.OPEN);
            mistake.setResolvedAt(null);
        }
        mistake.setUpdatedAt(now);
    }

    private static MistakeOccurrence occurrence(UUID mistakeId, UUID submissionId, Instant seenAt) {
        MistakeOccurrence occurrence = new MistakeOccurrence();
        occurrence.setMistakeId(mistakeId);
        occurrence.setSubmissionId(submissionId);
        occurrence.setSeenAt(seenAt);
        return occurrence;
    }
}
