package com.ielts.speaking.learner.drill.dto;

/**
 * Longer shadowing passage and where it came from. The source is either the
 * grading result's sample answer or a fallback excerpt from the learner's
 * original transcript. No runtime AI generation is involved.
 */
public record DrillLongShadowing(String text, String source) {
}
