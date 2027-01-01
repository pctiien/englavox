package com.ielts.speaking.learner.events.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.dto.LearningEventBatchResponse;
import com.ielts.speaking.learner.events.dto.LearningEventRequest;
import com.ielts.speaking.learner.events.entity.LearningEvent;
import com.ielts.speaking.learner.events.repository.LearningEventRepository;
import java.util.List;
import java.util.Map;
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
}
