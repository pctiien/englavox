package com.ielts.speaking.learner.drill.dto;

public record DrillMinimalPair(
        String target,
        String distractor,
        String target_ipa,
        String distractor_ipa
) {
}
