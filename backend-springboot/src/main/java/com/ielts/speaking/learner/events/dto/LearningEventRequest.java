package com.ielts.speaking.learner.events.dto;

import com.ielts.speaking.learner.events.entity.LearningEvent;
import java.time.Instant;
import java.util.Map;

public record LearningEventRequest(
        String name,
        Integer schema_version,
        Map<String, Object> properties,
        Instant occurred_at
) {
}
