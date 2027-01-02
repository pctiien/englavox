package com.ielts.speaking.learner.drill.dto;

import java.util.List;
import java.util.UUID;

public record PracticeDrillResponse(
        UUID mistake_id,
        String type,
        String set,
        String title,
        String explanation,
        UUID source_job_id,
        String source_question,
        String source_part,
        int occurrences,
        boolean available,
        String unavailable_reason,
        DrillPronunciation pronunciation,
        List<DrillQuestion> questions,
        String next_set
) {
}
