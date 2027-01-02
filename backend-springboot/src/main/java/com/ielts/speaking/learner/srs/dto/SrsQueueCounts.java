package com.ielts.speaking.learner.srs.dto;

public record SrsQueueCounts(
        long due,
        long total,
        long new_cards,
        long mistakes,
        long phrases,
        long due_mistakes,
        long due_phrases
) {
}
