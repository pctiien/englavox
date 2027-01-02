package com.ielts.speaking.learner.events.event;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record RetryCompletedEvent(
        UUID userId,
        UUID sourceAttemptId,
        UUID retryAttemptId,
        UUID fixId,
        String fixType,
        String criterionKey,
        Double overallDelta,
        Double criterionDelta,
        Map<String, Double> criterionDeltas,
        boolean improved,
        Instant occurredAt
) {
}
