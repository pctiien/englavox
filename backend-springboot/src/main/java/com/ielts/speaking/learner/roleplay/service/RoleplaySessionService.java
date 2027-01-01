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
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RoleplaySessionService {

    private static final Set<String> ROLES = Set.of("user", "assistant");

    private final RoleplaySessionRepository sessionRepository;
    private final RoleplayMessageRepository messageRepository;

    public RoleplaySessionService(
            RoleplaySessionRepository sessionRepository,
            RoleplayMessageRepository messageRepository
    ) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
    }

    @Transactional(readOnly = true)
    public List<RoleplaySessionResponse> list(UUID userId) {
        return sessionRepository.findByUserIdOrderByStartedAtDesc(userId).stream()
                .map(RoleplaySessionService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public RoleplaySessionDetailResponse get(UUID userId, UUID sessionId) {
        RoleplaySession session = requireOwned(userId, sessionId);
        return new RoleplaySessionDetailResponse(
                toResponse(session),
                messageRepository.findBySessionIdOrderBySeqAsc(sessionId).stream()
                        .map(RoleplaySessionService::toResponse)
                        .toList());
    }

    @Transactional
    public RoleplaySessionResponse create(UUID userId, RoleplaySessionCreateRequest request) {
        if (request == null) throw badRequest("Roleplay session payload is required.");
        String scenarioId = requireText(request.scenario_id(), 100, "scenario_id");
        String title = optionalText(request.scenario_title(), 255, "scenario_title");
        String level = optionalText(request.level(), 10, "level");
        String opening = optionalText(request.opening_message(), 10000, "opening_message");

        Instant now = Instant.now();
        RoleplaySession session = new RoleplaySession();
        session.setId(UUID.randomUUID());
        session.setUserId(userId);
        session.setScenarioId(scenarioId);
        session.setScenarioTitle(title);
        session.setLevel(level);
        session.setStartedAt(now);
        session.setMessageCount(0);
        session = sessionRepository.save(session);
        if (opening != null) {
            appendInternal(session, "assistant", opening, now);
            session = sessionRepository.save(session);
        }
        return toResponse(session);
    }

    @Transactional
    public RoleplayMessageResponse append(UUID userId, UUID sessionId, RoleplayMessageRequest request) {
        if (request == null) throw badRequest("Roleplay message payload is required.");
        String role = requireText(request.role(), 20, "role").toLowerCase();
        if (!ROLES.contains(role)) throw badRequest("Unsupported message role.");
        String content = requireText(request.content(), 10000, "content");
        RoleplaySession session = requireOwned(userId, sessionId);
        if (session.getEndedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Roleplay session has ended.");
        }
        RoleplayMessage message = appendInternal(session, role, content, Instant.now());
        sessionRepository.save(session);
        return toResponse(message);
    }

    @Transactional
    public RoleplaySessionResponse end(UUID userId, UUID sessionId) {
        RoleplaySession session = requireOwned(userId, sessionId);
        if (session.getEndedAt() == null) {
            session.setEndedAt(Instant.now());
            session = sessionRepository.save(session);
        }
        return toResponse(session);
    }

    @Transactional
    public RoleplaySessionDetailResponse reopen(UUID userId, UUID sessionId) {
        RoleplaySession session = requireOwned(userId, sessionId);
        boolean anotherActive = sessionRepository
                .findByUserIdAndEndedAtIsNullOrderByStartedAtDesc(userId)
                .stream()
                .anyMatch(candidate -> !candidate.getId().equals(sessionId));
        if (anotherActive) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Another roleplay session is already active.");
        }
        if (session.getEndedAt() != null) {
            session.setEndedAt(null);
            sessionRepository.save(session);
        }
        return new RoleplaySessionDetailResponse(
                toResponse(session),
                messageRepository.findBySessionIdOrderBySeqAsc(sessionId).stream()
                        .map(RoleplaySessionService::toResponse)
                        .toList());
    }

    @Transactional
    public void delete(UUID userId, UUID sessionId) {
        RoleplaySession session = requireOwned(userId, sessionId);
        // roleplay_messages.session_id has ON DELETE CASCADE in V5.
        sessionRepository.delete(session);
    }

    private RoleplaySession requireOwned(UUID userId, UUID sessionId) {
        return sessionRepository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Roleplay session not found."));
    }

    private RoleplayMessage appendInternal(RoleplaySession session, String role, String content, Instant now) {
        int seq = (session.getMessageCount() == null ? 0 : session.getMessageCount()) + 1;
        RoleplayMessage message = new RoleplayMessage();
        message.setSessionId(session.getId());
        message.setUserId(session.getUserId());
        message.setRole(role);
        message.setContent(content);
        message.setSeq(seq);
        message.setCreatedAt(now);
        RoleplayMessage saved = messageRepository.save(message);
        session.setMessageCount(seq);
        return saved;
    }

    private static RoleplaySessionResponse toResponse(RoleplaySession session) {
        return new RoleplaySessionResponse(
                session.getId(),
                session.getScenarioId(),
                session.getScenarioTitle(),
                session.getLevel(),
                session.getStartedAt(),
                session.getEndedAt(),
                session.getMessageCount() == null ? 0 : session.getMessageCount());
    }

    private static RoleplayMessageResponse toResponse(RoleplayMessage message) {
        return new RoleplayMessageResponse(
                message.getId(),
                message.getRole(),
                message.getContent(),
                message.getSeq() == null ? 0 : message.getSeq(),
                message.getCreatedAt());
    }

    private static String requireText(String value, int maxLength, String field) {
        if (value == null || value.isBlank()) throw badRequest(field + " is required.");
        String normalized = value.trim();
        if (normalized.length() > maxLength) throw badRequest(field + " is too long.");
        return normalized;
    }

    private static String optionalText(String value, int maxLength, String field) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > maxLength) throw badRequest(field + " is too long.");
        return normalized;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
