package com.ielts.speaking.speaking.dto;

import java.time.Instant;

/** One voice recording shown in the privacy overview. */
public record SpeakingRecordingResponse(
        String job_id,
        String ielts_part,
        String question,
        Integer duration_seconds,
        Instant created_at,
        Long size_bytes
) {
}
