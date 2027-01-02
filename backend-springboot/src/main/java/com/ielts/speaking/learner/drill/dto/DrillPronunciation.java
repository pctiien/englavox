package com.ielts.speaking.learner.drill.dto;

public record DrillPronunciation(
        String original_word,
        String word,
        String ipa,
        Double score,
        String issue,
        DrillMinimalPair minimal_pair,
        String chunk,
        String source_excerpt,
        DrillLongShadowing long_shadowing
) {
}
