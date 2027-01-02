package com.ielts.speaking.learner.mistake.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record MistakeResponse(
        UUID id,
        String type,
        String title,
        String explanation,
        String status,
        UUID source_job_id,
        String source_question,
        String source_part,
        Map<String, Object> evidence,
        int occurrences,
        Instant first_seen_at,
        Instant last_seen_at,
        Instant resolved_at,
        Instant ignored_at
) {
}
