package com.ielts.speaking.learner.events.event;

import java.time.Instant;
import java.util.UUID;

public record RetryStartedEvent(
        UUID userId,
        UUID sourceAttemptId,
        UUID retryAttemptId,
        UUID fixId,
        String fixType,
        String criterionKey,
        String sourcePart,
        Instant occurredAt
) {
}
