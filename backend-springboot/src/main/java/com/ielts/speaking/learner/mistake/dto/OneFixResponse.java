package com.ielts.speaking.learner.mistake.dto;

import java.util.Map;
import java.util.UUID;

/** The single recommended fix for one graded speaking attempt, or an explicit no-fix state. */
public record OneFixResponse(
        UUID source_job_id,
        boolean has_fix,
        UUID mistake_id,
        String type,
        String title,
        String why,
        Integer occurrences,
        Map<String, Object> evidence,
        String source_question,
        String source_part
) {
}
