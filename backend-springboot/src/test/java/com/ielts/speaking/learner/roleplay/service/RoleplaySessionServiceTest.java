package com.ielts.speaking.learner.roleplay.service;

import com.ielts.speaking.learner.roleplay.dto.RoleplayMessageRequest;
import com.ielts.speaking.learner.roleplay.dto.RoleplayMessageResponse;
import com.ielts.speaking.learner.roleplay.dto.RoleplaySessionCreateRequest;
import com.ielts.speaking.learner.roleplay.dto.RoleplaySessionDetailResponse;
import com.ielts.speaking.learner.roleplay.dto.RoleplaySessionResponse;
import com.ielts.speaking.learner.roleplay.entity.RoleplayMessage;
import com.ielts.speaking.learner.roleplay.entity.RoleplaySession;
import com.ielts.speaking.learner.roleplay.repository.RoleplayMessageRepository;
import com.ielts.speaking.learner.roleplay.repository.RoleplaySessionRepository;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RoleplaySessionServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID SESSION_ID = UUID.fromString("55555555-5555-5555-5555-555555555555");

    private RoleplaySessionRepository sessionRepository;
    private RoleplayMessageRepository messageRepository;
    private RoleplaySessionService service;

    @BeforeEach
    void setUp() {
        sessionRepository = Mockito.mock(RoleplaySessionRepository.class);
        messageRepository = Mockito.mock(RoleplayMessageRepository.class);
        service = new RoleplaySessionService(sessionRepository, messageRepository);
        when(sessionRepository.save(any(RoleplaySession.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(messageRepository.save(any(RoleplayMessage.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createsSessionAndStoresTheOpeningMessage() {
        RoleplaySessionResponse response = service.create(USER_ID,
                new RoleplaySessionCreateRequest("hotel_checkin", "At the hotel", "B1",
                        "  Good evening. Welcome to the Grand Hotel.  "));

        assertNotNull(response.id());
        assertEquals("hotel_checkin", response.scenario_id());
        assertEquals("B1", response.level());
        assertEquals(1, response.message_count());
        assertEquals(null, response.ended_at());
        ArgumentCaptor<RoleplayMessage> captor = ArgumentCaptor.forClass(RoleplayMessage.class);
        verify(messageRepository).save(captor.capture());
        assertEquals("assistant", captor.getValue().getRole());
        assertEquals(1, captor.getValue().getSeq());
        assertTrue(captor.getValue().getContent().startsWith("Good evening."));
    }

    @Test
    void appendsTheNextSequencedMessage() {
        RoleplaySession session = activeSession();
        session.setMessageCount(1);
        when(sessionRepository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.of(session));

        RoleplayMessageResponse response = service.append(USER_ID, SESSION_ID,
                new RoleplayMessageRequest("user", " I have a reservation. "));

        ArgumentCaptor<RoleplayMessage> captor = ArgumentCaptor.forClass(RoleplayMessage.class);
        verify(messageRepository).save(captor.capture());
        assertEquals(2, captor.getValue().getSeq());
        assertEquals("user", captor.getValue().getRole());
        assertEquals("I have a reservation.", captor.getValue().getContent());
        assertEquals(2, response.seq());
        assertEquals(2, session.getMessageCount());
    }

    @Test
    void rejectsMessagesAfterTheSessionHasEnded() {
        RoleplaySession session = activeSession();
        session.setEndedAt(Instant.now());
        when(sessionRepository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.of(session));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.append(USER_ID, SESSION_ID,
                        new RoleplayMessageRequest("user", "One more thing.")));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
    }

    @Test
    void reopensAnEndedSessionAndReturnsTheTranscript() {
        RoleplaySession session = activeSession();
        session.setEndedAt(Instant.now());
        session.setMessageCount(1);
        RoleplayMessage message = new RoleplayMessage();
        message.setId(1L);
        message.setRole("assistant");
        message.setContent("Welcome.");
        message.setSeq(1);
        message.setCreatedAt(Instant.now());
        when(sessionRepository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.of(session));
        when(sessionRepository.findByUserIdAndEndedAtIsNullOrderByStartedAtDesc(USER_ID)).thenReturn(List.of());
        when(messageRepository.findBySessionIdOrderBySeqAsc(SESSION_ID)).thenReturn(List.of(message));

        RoleplaySessionDetailResponse detail = service.reopen(USER_ID, SESSION_ID);

        assertNull(session.getEndedAt());
        assertNull(detail.session().ended_at());
        assertEquals(1, detail.messages().size());
        assertEquals("Welcome.", detail.messages().get(0).content());
        verify(sessionRepository).save(session);
    }

    @Test
    void refusesToReopenWhenAnotherSessionIsActive() {
        RoleplaySession session = activeSession();
        session.setEndedAt(Instant.now());
        RoleplaySession other = activeSession();
        other.setId(UUID.randomUUID());
        when(sessionRepository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.of(session));
        when(sessionRepository.findByUserIdAndEndedAtIsNullOrderByStartedAtDesc(USER_ID))
                .thenReturn(List.of(other));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.reopen(USER_ID, SESSION_ID));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertNotNull(session.getEndedAt());
        verify(sessionRepository, never()).save(session);
    }

    @Test
    void deletesAnOwnedSession() {
        RoleplaySession session = activeSession();
        when(sessionRepository.findByIdAndUserId(SESSION_ID, USER_ID)).thenReturn(Optional.of(session));

        service.delete(USER_ID, SESSION_ID);

        verify(sessionRepository).delete(session);
    }

    private RoleplaySession activeSession() {
        RoleplaySession session = new RoleplaySession();
        session.setId(SESSION_ID);
        session.setUserId(USER_ID);
        session.setScenarioId("hotel_checkin");
        session.setStartedAt(Instant.now());
        return session;
    }
}
