package com.ielts.speaking.learner.events.service;

import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.entity.LearningEventName;
import com.ielts.speaking.learner.events.event.RetryCompletedEvent;
import com.ielts.speaking.learner.events.event.RetryStartedEvent;
import com.ielts.speaking.learner.events.event.SrsReviewedEvent;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;

class LearningEventDomainListenerTest {

    private static final UUID USER = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final Instant NOW = Instant.parse("2027-01-02T05:00:00Z");

    private LearningEventRecorder recorder;
    private LearningEventDomainListener listener;

    @BeforeEach
    void setUp() {
        recorder = Mockito.mock(LearningEventRecorder.class);
        listener = new LearningEventDomainListener(recorder);
    }

    @Test
    void srsReviewedUsesTheEnumAndNumericRatingProperties() {
        UUID cardId = UUID.randomUUID();
        listener.onSrsReviewed(new SrsReviewedEvent(USER, "phrase", cardId, 3, 4, NOW));

        ArgumentCaptor<Map<String, Object>> properties = mapCaptor();
        verify(recorder).record(eq(USER), eq(LearningEventName.SRS_REVIEWED), properties.capture(), eq(NOW));
        assertEquals(cardId.toString(), properties.getValue().get("card_id"));
        assertEquals("phrase", properties.getValue().get("card_type"));
        assertEquals(3, properties.getValue().get("rating"));
        assertEquals(4, properties.getValue().get("next_interval_days"));
    }

    @Test
    void retryStartedAndCompletedCarryOnlyOpaqueIdsTypesAndNumbers() {
        UUID sourceId = UUID.randomUUID();
        UUID retryId = UUID.randomUUID();
        UUID fixId = UUID.randomUUID();
        listener.onRetryStarted(new RetryStartedEvent(
                USER, sourceId, retryId, fixId, "pronunciation", "pronunciation", "Part 1", NOW));
        ArgumentCaptor<Map<String, Object>> startedProps = mapCaptor();
        verify(recorder).record(eq(USER), eq(LearningEventName.RETRY_STARTED), startedProps.capture(), eq(NOW));
        assertEquals(sourceId.toString(), startedProps.getValue().get("source_attempt_id"));
        assertEquals(retryId.toString(), startedProps.getValue().get("retry_attempt_id"));
        assertEquals(fixId.toString(), startedProps.getValue().get("fix_id"));
        assertFalse(startedProps.getValue().containsKey("question"));
        assertFalse(startedProps.getValue().containsKey("transcript"));

        listener.onRetryCompleted(new RetryCompletedEvent(
                USER, sourceId, retryId, fixId, "pronunciation", "pronunciation",
                0.5, 1.0, Map.of("pronunciation", 1.0), true, NOW));
        ArgumentCaptor<Map<String, Object>> completedProps = mapCaptor();
        verify(recorder).record(eq(USER), eq(LearningEventName.RETRY_COMPLETED), completedProps.capture(), eq(NOW));
        assertEquals(0.5, completedProps.getValue().get("overall_delta"));
        assertEquals(1.0, completedProps.getValue().get("criterion_delta"));
        assertEquals(true, completedProps.getValue().get("improved"));
        assertEquals(Map.of("pronunciation", 1.0), completedProps.getValue().get("criterion_deltas"));
    }

    @Test
    void eventFailureNeverPropagatesToTheBusinessFlow() {
        doThrow(new IllegalStateException("database unavailable")).when(recorder)
                .record(any(), any(), any(), any());

        listener.onSrsReviewed(new SrsReviewedEvent(USER, "mistake", UUID.randomUUID(), 3, 3, NOW));

        assertTrue(true);
    }

    @SuppressWarnings("unchecked")
    private static ArgumentCaptor<Map<String, Object>> mapCaptor() {
        return (ArgumentCaptor<Map<String, Object>>) (ArgumentCaptor<?>) ArgumentCaptor.forClass(Map.class);
    }
}
