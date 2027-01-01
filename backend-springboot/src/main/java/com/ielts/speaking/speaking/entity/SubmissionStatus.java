package com.ielts.speaking.speaking.entity;

/**
 * Lifecycle states of a speaking submission, synchronized with the AI worker
 * status reporting through {@code job_status:{jobId}}.
 */
public enum SubmissionStatus {
    PENDING,
    PROCESSING_AUDIO,
    GRADING_LLM,
    COMPLETED,
    FAILED
}
