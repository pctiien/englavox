package com.ielts.speaking.learner.events.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.dto.LearningEventBatchResponse;
import com.ielts.speaking.learner.events.dto.LearningEventRequest;
import com.ielts.speaking.learner.events.entity.LearningEvent;
import com.ielts.speaking.learner.events.repository.LearningEventRepository;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Ingests versioned product events. Callers must not send transcripts, audio URLs, contact
 * details or any other personal data in properties; this service only stores the event name,
 * schema version, a bounded JSON object and timestamps.
 */
@Service
public class LearningEventService {

    private static final int MAX_BATCH_SIZE = 50;
    private static final int MAX_PROPERTIES_BYTES = 4096;
    private static final int CURRENT_SCHEMA_VERSION = 1;

    private static final Set<String> EVENT_NAMES = Set.of(
            "onboarding_started", "onboarding_completed", "placement_started", "placement_completed",
            "goal_set", "attempt_started", "attempt_submitted", "feedback_viewed", "fix_selected",
            "retry_started", "retry_completed", "srs_card_added", "srs_reviewed", "plan_opened",
            "plan_item_started", "plan_item_completed", "plan_item_skipped", "phoneme_drill_started",
            "phoneme_drill_completed", "roleplay_started", "roleplay_ended", "roleplay_history_viewed",
            "exam_started", "exam_part_completed", "exam_completed", "exam_abandoned",
            "quota_exhausted", "paywall_viewed", "upgrade_started", "score_report_viewed",
            "legacy_import_completed", "vocab_notebook_created", "vocab_notebook_deleted",
            "vocab_entry_added", "vocab_entry_deleted", "flashcard_reviewed", "mock_session_saved",
            "roleplay_message_added", "learner_profile_updated"
    );

    private final LearningEventRepository repository;
    private final ObjectMapper objectMapper;

    public LearningEventService(LearningEventRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public LearningEventBatchResponse ingest(UUID userId, LearningEventBatchRequest request) {
        if (request == null || request.events() == null) {
            throw badRequest("events are required.");
        }
        if (request.events().size() > MAX_BATCH_SIZE) {
            throw badRequest("Too many events in one batch.");
        }
        Instant now = Instant.now();
        List<LearningEvent> events = new ArrayList<>();
        for (LearningEventRequest input : request.events()) {
            if (input == null || input.name() == null || input.name().isBlank()) {
                throw badRequest("Each event needs a name.");
            }
            String name = input.name().trim();
            if (!EVENT_NAMES.contains(name)) {
                throw badRequest("Unsupported event name.");
            }
            int version = input.schema_version() == null ? CURRENT_SCHEMA_VERSION : input.schema_version();
            if (version != CURRENT_SCHEMA_VERSION) {
                throw badRequest("Unsupported event schema_version.");
            }
            Map<String, Object> properties = input.properties() == null
                    ? new LinkedHashMap<>()
                    : new LinkedHashMap<>(input.properties());
            if (serializedSize(properties) > MAX_PROPERTIES_BYTES) {
                throw badRequest("Event properties are too large.");
            }
            LearningEvent event = new LearningEvent();
            event.setUserId(userId);
            event.setEventName(name);
            event.setSchemaVersion(version);
            event.setProperties(properties);
            event.setOccurredAt(input.occurred_at() == null ? now : input.occurred_at());
            event.setReceivedAt(now);
            events.add(event);
        }
        repository.saveAll(events);
        return new LearningEventBatchResponse(events.size());
    }

    private int serializedSize(Map<String, Object> properties) {
        try {
            return objectMapper.writeValueAsString(properties).getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
        } catch (JsonProcessingException exception) {
            throw badRequest("Event properties are not valid JSON.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
