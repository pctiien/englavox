package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.entity.MistakeType;
import java.util.Map;

/** One normalized candidate extracted from a completed grading result. */
public record MistakeCandidate(
        MistakeType type,
        String normalizedKey,
        String title,
        String explanation,
        Map<String, Object> evidence
) {
}
