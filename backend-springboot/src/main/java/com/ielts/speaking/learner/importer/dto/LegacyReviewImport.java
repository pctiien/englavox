package com.ielts.speaking.learner.importer.dto;

import java.time.Instant;

public record LegacyReviewImport(
        String client_entry_id,
        Integer known,
        Integer again,
        Integer streak,
        Instant last_reviewed_at,
        Instant due_at
) {
}
