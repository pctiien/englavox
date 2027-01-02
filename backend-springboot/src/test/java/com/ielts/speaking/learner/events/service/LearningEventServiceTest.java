package com.ielts.speaking.learner.events.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.dto.LearningEventBatchResponse;
import com.ielts.speaking.learner.events.dto.LearningEventRequest;
import com.ielts.speaking.learner.events.entity.LearningEvent;
import com.ielts.speaking.learner.events.entity.LearningEventName;
import com.ielts.speaking.learner.events.repository.LearningEventRepository;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class LearningEventServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");

    private LearningEventRepository repository;
    private LearningEventService service;

    @BeforeEach
    void setUp() {
        repository = Mockito.mock(LearningEventRepository.class);
        service = new LearningEventService(repository, new ObjectMapper());
    }

    @Test
    void acceptsAValidVersionedEvent() {
        LearningEventBatchResponse response = service.ingest(USER_ID, new LearningEventBatchRequest(List.of(
                new LearningEventRequest("srs_reviewed", 1, Map.of("entry_id", "abc", "known", true), null))));

        assertEquals(1, response.accepted());
        Mockito.verify(repository).saveAll(Mockito.anyList());
    }

    @Test
    void rejectsUnknownEventNameAndUnsupportedSchemaVersion() {
        ResponseStatusException unknown = assertThrows(ResponseStatusException.class,
                () -> service.ingest(USER_ID, new LearningEventBatchRequest(List.of(
                        new LearningEventRequest("not_in_taxonomy", 1, Map.of(), null)))));
        assertEquals(HttpStatus.BAD_REQUEST, unknown.getStatusCode());

        ResponseStatusException version = assertThrows(ResponseStatusException.class,
                () -> service.ingest(USER_ID, new LearningEventBatchRequest(List.of(
                        new LearningEventRequest("srs_reviewed", 2, Map.of(), null)))));
        assertEquals(HttpStatus.BAD_REQUEST, version.getStatusCode());
    }

    @Test
    void rejectsBatchesOverTheLimit() {
        List<LearningEventRequest> events = IntStream.range(0, 51)
                .mapToObj(index -> new LearningEventRequest("srs_reviewed", 1, Map.of(), null))
                .toList();

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.ingest(USER_ID, new LearningEventBatchRequest(events)));
        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void enumPreservesEveryExistingWireName() {
        Set<String> expected = Set.of(
                "onboarding_started", "onboarding_completed", "placement_started",
                "placement_completed", "goal_set", "attempt_started", "attempt_submitted",
                "feedback_viewed", "fix_selected", "retry_started", "retry_completed",
                "srs_card_added", "srs_reviewed", "plan_opened", "plan_item_started",
                "plan_item_completed", "plan_item_skipped", "phoneme_drill_started",
                "phoneme_drill_completed", "roleplay_started", "roleplay_ended",
                "roleplay_history_viewed", "exam_started", "exam_part_completed",
                "exam_completed", "exam_abandoned", "quota_exhausted", "paywall_viewed",
                "upgrade_started", "score_report_viewed", "legacy_import_completed",
                "vocab_notebook_created", "vocab_notebook_deleted", "vocab_entry_added",
                "vocab_entry_deleted", "flashcard_reviewed", "mock_session_saved",
                "roleplay_message_added", "learner_profile_updated");
        Set<String> actual = java.util.Arrays.stream(LearningEventName.values())
                .map(LearningEventName::wireName)
                .collect(java.util.stream.Collectors.toSet());

        assertEquals(expected.size(), LearningEventName.values().length);
        assertEquals(expected, actual);
        for (LearningEventName name : LearningEventName.values()) {
            assertEquals(name, LearningEventName.fromWire(name.wireName()).orElseThrow());
            assertEquals(name.wireName(), name.toString());
        }
        assertEquals(LearningEventName.SRS_REVIEWED, LearningEventName.fromWire("srs_reviewed").orElseThrow());
        assertEquals(Optional.empty(), LearningEventName.fromWire("SRS_REVIEWED"));
        assertEquals(Optional.empty(), LearningEventName.fromWire("not_in_taxonomy"));
    }

    @Test
    void rejectsDifferentlyCasedNamesInsteadOfSilentlyRewritingThem() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.ingest(USER_ID, new LearningEventBatchRequest(List.of(
                        new LearningEventRequest("SRS_REVIEWED", 1, Map.of(), null)))));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        Mockito.verify(repository, Mockito.never()).saveAll(Mockito.anyList());
        assertEquals(Optional.empty(), LearningEventName.fromWire(" SRS_REVIEWED "));
    }
}
