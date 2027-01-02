package com.ielts.speaking.learner.vocabulary.dto;

import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import java.time.Instant;
import java.util.UUID;

public record FlashcardReviewResponse(
        UUID entry_id,
        int known,
        int again,
        int streak,
        Instant last_reviewed_at,
        Instant due_at,
        Double difficulty,
        Double stability,
        int reps,
        int lapses,
        String scheduler,
        Integer last_rating
) {
}
