package com.ielts.speaking.learner.drill.dto;

import java.util.List;

/**
 * One practice question. {@code kind} is presentation metadata (for example minimal_contrast,
 * error_surgery, rewrite, sentence_upgrade or context_clue); the client does not re-grade it.
 */
public record DrillQuestion(
        String id,
        String kind,
        String prompt,
        String context,
        String highlight,
        List<DrillOption> options,
        String correct_option_id,
        String explanation,
        String answer,
        String placeholder
) {
    /**
     * Backwards-compatible constructor for multiple-choice and grammar
     * questions that do not need a free-text answer.
     */
    public DrillQuestion(
            String id,
            String kind,
            String prompt,
            String context,
            String highlight,
            List<DrillOption> options,
            String correct_option_id,
            String explanation
    ) {
        this(id, kind, prompt, context, highlight, options, correct_option_id, explanation, null, null);
    }
}
