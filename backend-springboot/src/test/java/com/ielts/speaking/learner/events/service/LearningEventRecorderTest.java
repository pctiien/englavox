package com.ielts.speaking.learner.events.service;

import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.entity.LearningEventName;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

class LearningEventRecorderTest {

    @Test
    void recordsThroughTheValidatedIngestPathUsingTheEnumWireName() {
        LearningEventService eventService = Mockito.mock(LearningEventService.class);
        LearningEventRecorder recorder = new LearningEventRecorder(eventService);
        UUID userId = UUID.randomUUID();
        Instant at = Instant.parse("2027-01-02T05:00:00Z");

        recorder.record(userId, LearningEventName.FEEDBACK_VIEWED, Map.of("result_id", "abc"), at);

        org.mockito.ArgumentCaptor<LearningEventBatchRequest> request =
                org.mockito.ArgumentCaptor.forClass(LearningEventBatchRequest.class);
        verify(eventService).ingest(eq(userId), request.capture());
        org.junit.jupiter.api.Assertions.assertEquals(1, request.getValue().events().size());
        org.junit.jupiter.api.Assertions.assertEquals(
                "feedback_viewed", request.getValue().events().get(0).name());
        org.junit.jupiter.api.Assertions.assertEquals(at, request.getValue().events().get(0).occurred_at());
    }
}
