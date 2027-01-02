package com.ielts.speaking.learner.srs.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record SrsCardResponse(
        String card_type,
        UUID card_id,
        String title,
        String detail,
        String ipa,
        String origin,
        UUID source_job_id,
        String source_question,
        String source_part,
        Map<String, Object> evidence,
        int occurrences,
        boolean is_new,
        String state,
        Instant due_at,
        Instant last_reviewed_at,
        Double difficulty,
        Double stability,
        int reps,
        int lapses,
        SrsNextIntervals next_intervals
) {
}
