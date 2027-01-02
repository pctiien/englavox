package com.ielts.speaking.learner.srs.dto;

import java.time.Instant;
import java.util.UUID;

public record SrsReviewResponse(
        String card_type,
        UUID card_id,
        int rating,
        Double previous_difficulty,
        Double previous_stability,
        double difficulty,
        double stability,
        int reps,
        int lapses,
        int next_interval_days,
        Instant due_at,
        Instant reviewed_at,
        String scheduler,
        boolean first_review
) {
}
