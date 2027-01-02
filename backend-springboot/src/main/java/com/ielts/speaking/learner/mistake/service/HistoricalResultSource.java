package com.ielts.speaking.learner.mistake.service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Port for reading completed speaking results without importing the speaking feature into the
 * learner feature. The implementation lives in the speaking feature and is owner-scoped.
 */
public interface HistoricalResultSource {

    Optional<HistoricalResult> findCompletedResult(UUID userId, UUID submissionId);

    List<HistoricalResult> findCompletedUnprocessed(UUID userId, int limit);

    record HistoricalResult(
            UUID submissionId,
            UUID userId,
            String sourcePart,
            String sourceQuestion,
            Map<String, Object> result,
            Instant attemptAt
    ) {
    }
}
