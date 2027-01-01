package com.ielts.speaking.speaking.dto;

import java.math.BigDecimal;
import java.time.Instant;

/** One submission row in GET /api/v1/speaking/history. */
public record PronunciationHistoryItem(
        String job_id,
        String ielts_part,
        String question,
        Integer duration_seconds,
        String status,
        BigDecimal overall_band,
        Instant created_at,
        boolean has_audio
) {
}
