package com.ielts.speaking.learner.mistake.dto;

/** Whole-account mistake counts, independent of the current list filters. */
public record MistakeCounts(
        long total,
        long open,
        long resolved,
        long ignored
) {
}
