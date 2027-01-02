package com.ielts.speaking.learner.events.event;

import java.time.Instant;
import java.util.UUID;

public record SrsReviewedEvent(
        UUID userId,
        String cardType,
        UUID cardId,
        int rating,
        int nextIntervalDays,
        Instant occurredAt
) {
}
