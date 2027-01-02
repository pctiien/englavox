package com.ielts.speaking.learner.events.service;

import com.ielts.speaking.learner.events.entity.LearningEventName;
import com.ielts.speaking.learner.events.event.RetryCompletedEvent;
import com.ielts.speaking.learner.events.event.RetryStartedEvent;
import com.ielts.speaking.learner.events.event.SrsReviewedEvent;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Turns domain events into the H2.7 learner events after the business transaction commits.
 * Properties are opaque IDs, numeric values and type strings only.
 */
@Component
public class LearningEventDomainListener {

    private static final Logger log = LoggerFactory.getLogger(LearningEventDomainListener.class);

    private final LearningEventRecorder recorder;

    public LearningEventDomainListener(LearningEventRecorder recorder) {
        this.recorder = recorder;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onSrsReviewed(SrsReviewedEvent event) {
        log.debug("Handling srs_reviewed domain event for card {}.", event.cardId());
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("card_id", event.cardId().toString());
        properties.put("card_type", event.cardType());
        properties.put("rating", event.rating());
        properties.put("next_interval_days", event.nextIntervalDays());
        record(event.userId(), LearningEventName.SRS_REVIEWED, properties, event.occurredAt());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onRetryStarted(RetryStartedEvent event) {
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("source_attempt_id", event.sourceAttemptId().toString());
        properties.put("retry_attempt_id", event.retryAttemptId().toString());
        properties.put("fix_id", event.fixId().toString());
        putIfPresent(properties, "fix_type", event.fixType());
        putIfPresent(properties, "criterion_key", event.criterionKey());
        putIfPresent(properties, "source_part", event.sourcePart());
        record(event.userId(), LearningEventName.RETRY_STARTED, properties, event.occurredAt());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onRetryCompleted(RetryCompletedEvent event) {
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("source_attempt_id", event.sourceAttemptId().toString());
        properties.put("retry_attempt_id", event.retryAttemptId().toString());
        properties.put("fix_id", event.fixId().toString());
        putIfPresent(properties, "fix_type", event.fixType());
        putIfPresent(properties, "criterion_key", event.criterionKey());
        putIfPresent(properties, "overall_delta", event.overallDelta());
        putIfPresent(properties, "criterion_delta", event.criterionDelta());
        if (event.criterionDeltas() != null && !event.criterionDeltas().isEmpty()) {
            properties.put("criterion_deltas", event.criterionDeltas());
        }
        properties.put("improved", event.improved());
        record(event.userId(), LearningEventName.RETRY_COMPLETED, properties, event.occurredAt());
    }

    private void record(
            java.util.UUID userId,
            LearningEventName name,
            Map<String, Object> properties,
            Instant occurredAt
    ) {
        try {
            recorder.record(userId, name, properties, occurredAt);
        } catch (RuntimeException exception) {
            // Analytics must never affect grading, scheduling or review responses.
            log.warn("Could not record server-side learner event {}.", name.wireName(), exception);
        }
    }

    private static void putIfPresent(Map<String, Object> properties, String key, Object value) {
        if (value != null) properties.put(key, value);
    }
}
