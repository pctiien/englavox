package com.ielts.speaking.learner.events.service;

import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.dto.LearningEventRequest;
import com.ielts.speaking.learner.events.entity.LearningEventName;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/** Server-side emission through the same validated event path used by HTTP clients. */
@Service
public class LearningEventRecorder {

    private final LearningEventService eventService;

    public LearningEventRecorder(LearningEventService eventService) {
        this.eventService = eventService;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(
            UUID userId,
            LearningEventName name,
            Map<String, Object> properties,
            Instant occurredAt
    ) {
        eventService.ingest(userId, new LearningEventBatchRequest(List.of(
                new LearningEventRequest(name.wireName(), 1, properties, occurredAt))));
    }
}
