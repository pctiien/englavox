package com.ielts.speaking.learner.mistake.dto;

import java.util.List;

public record MistakeListResponse(
        List<MistakeResponse> items,
        MistakeCounts counts
) {
}
