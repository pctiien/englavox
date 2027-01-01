package com.ielts.speaking.learner.events.dto;

import com.ielts.speaking.learner.events.entity.LearningEvent;
import java.util.List;

public record LearningEventBatchRequest(
        List<LearningEventRequest> events
) {
}
