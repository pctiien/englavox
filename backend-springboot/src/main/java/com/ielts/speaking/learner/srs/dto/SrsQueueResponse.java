package com.ielts.speaking.learner.srs.dto;

import java.time.Instant;
import java.util.List;

public record SrsQueueResponse(
        List<SrsCardResponse> items,
        SrsQueueCounts counts,
        Instant generated_at,
        String scheduler,
        double desired_retention
) {
}
