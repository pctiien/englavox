package com.ielts.speaking.speaking.dto;

public record SubmitAudioResponse(
        String job_id,
        String status,
        int duration_seconds,
        String quota_used
) {
}
