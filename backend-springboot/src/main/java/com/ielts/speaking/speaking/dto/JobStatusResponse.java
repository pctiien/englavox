package com.ielts.speaking.speaking.dto;

/** Persisted fallback body of GET /api/v1/speaking/status/{jobId} when Redis has no cached status. */
public record JobStatusResponse(
        String job_id,
        String status,
        Object result
) {
}
