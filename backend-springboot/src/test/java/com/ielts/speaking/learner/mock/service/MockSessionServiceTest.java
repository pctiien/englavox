package com.ielts.speaking.learner.mock.service;

import com.ielts.speaking.learner.mock.dto.MockAnswerDto;
import com.ielts.speaking.learner.mock.dto.MockQuestionDto;
import com.ielts.speaking.learner.mock.dto.MockSessionRequest;
import com.ielts.speaking.learner.mock.dto.MockSessionResponse;
import com.ielts.speaking.learner.mock.entity.MockSession;
import com.ielts.speaking.learner.mock.repository.MockSessionRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MockSessionServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID SESSION_ID = UUID.fromString("44444444-4444-4444-4444-444444444444");

    private MockSessionRepository repository;
    private MockSessionService service;

    @BeforeEach
    void setUp() {
        repository = Mockito.mock(MockSessionRepository.class);
        service = new MockSessionService(repository);
        when(repository.save(any(MockSession.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void savesQuestionAndAnswerMetadataForANewSession() {
        when(repository.findByUserIdAndClientRef(USER_ID, "mock-local")).thenReturn(Optional.empty());

        MockSessionResponse response = service.save(USER_ID, new MockSessionRequest(
                "mock-local", "full", "completed",
                List.of(new MockQuestionDto("Part 2", "Describe a book.", true)),
                List.of(new MockAnswerDto("Describe a book.", "Part 2", "job-1")),
                Instant.parse("2027-01-01T10:00:00Z")));

        assertNotNull(response.id());
        assertEquals("mock-local", response.client_ref());
        assertEquals("full", response.mode());
        assertEquals("completed", response.status());
        assertEquals(1, response.questions().size());
        assertTrue(response.questions().get(0).cue_card());
        assertEquals("job-1", response.answers().get(0).job_id());
        assertEquals(Instant.parse("2027-01-01T10:00:00Z"), response.created_at());
    }

    @Test
    void updatesTheExistingSessionForTheSameClientRef() {
        MockSession existing = new MockSession();
        existing.setId(SESSION_ID);
        existing.setUserId(USER_ID);
        existing.setClientRef("mock-local");
        existing.setMode("part1");
        existing.setStatus("running");
        existing.setQuestions(List.of());
        existing.setAnswers(List.of());
        existing.setCreatedAt(Instant.parse("2027-01-01T10:00:00Z"));
        when(repository.findByUserIdAndClientRef(USER_ID, "mock-local")).thenReturn(Optional.of(existing));

        MockSessionResponse response = service.save(USER_ID, new MockSessionRequest(
                "mock-local", "full", "completed",
                List.of(new MockQuestionDto("Part 1", "Why music?", null)),
                List.of(new MockAnswerDto("Why music?", "Part 1", null)),
                null));

        assertEquals(SESSION_ID, response.id());
        assertEquals("full", response.mode());
        assertEquals("completed", response.status());
        assertEquals(1, response.questions().size());
        assertEquals(Instant.parse("2027-01-01T10:00:00Z"), response.created_at());
    }

    @Test
    void rejectsUnsupportedStatus() {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.save(USER_ID, new MockSessionRequest(
                        "mock-local", "full", "abandoned", List.of(), List.of(), null)));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void deletesAnOwnedSession() {
        MockSession existing = new MockSession();
        existing.setId(SESSION_ID);
        existing.setUserId(USER_ID);
        when(repository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.of(existing));

        service.delete(USER_ID, SESSION_ID);

        verify(repository).delete(existing);
    }

    @Test
    void rejectsDeletingAnotherUsersSession() {
        when(repository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.delete(USER_ID, SESSION_ID));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }
}
