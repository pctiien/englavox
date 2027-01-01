package com.ielts.speaking.learner.mock.service;

import com.ielts.speaking.learner.mock.dto.MockAnswerDto;
import com.ielts.speaking.learner.mock.dto.MockQuestionDto;
import com.ielts.speaking.learner.mock.dto.MockSessionRequest;
import com.ielts.speaking.learner.mock.dto.MockSessionResponse;
import com.ielts.speaking.learner.mock.entity.MockSession;
import com.ielts.speaking.learner.mock.repository.MockSessionRepository;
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

@Service
public class MockSessionService {

    private static final Set<String> STATUSES = Set.of("running", "completed");

    private final MockSessionRepository repository;

    public MockSessionService(MockSessionRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<MockSessionResponse> list(UUID userId) {
        return repository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(MockSessionService::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public MockSessionResponse get(UUID userId, UUID sessionId) {
        return toResponse(repository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> notFound("Mock session not found.")));
    }

    @Transactional
    public MockSessionResponse save(UUID userId, MockSessionRequest request) {
        if (request == null) throw badRequest("Mock session payload is required.");
        String mode = requireText(request.mode(), 32, "mode");
        String status = requireText(request.status(), 20, "status").toLowerCase();
        if (!STATUSES.contains(status)) throw badRequest("Unsupported mock session status.");
        String clientRef = normalizeRef(request.client_ref());
        MockSession session = clientRef == null
                ? null
                : repository.findByUserIdAndClientRef(userId, clientRef).orElse(null);
        Instant now = Instant.now();
        boolean creating = session == null;
        if (creating) {
            session = new MockSession();
            session.setId(UUID.randomUUID());
            session.setUserId(userId);
            session.setClientRef(clientRef);
            session.setCreatedAt(request.created_at() == null ? now : request.created_at());
        }
        session.setMode(mode);
        session.setStatus(status);
        session.setQuestions(toQuestionMaps(request.questions()));
        session.setAnswers(toAnswerMaps(request.answers()));
        session.setUpdatedAt(now);
        return toResponse(repository.save(session));
    }

    @Transactional
    public void delete(UUID userId, UUID sessionId) {
        MockSession session = repository.findByIdAndUserId(sessionId, userId)
                .orElseThrow(() -> notFound("Mock session not found."));
        repository.delete(session);
    }

    private static List<Map<String, Object>> toQuestionMaps(List<MockQuestionDto> questions) {
        if (questions == null) return new ArrayList<>();
        List<Map<String, Object>> result = new ArrayList<>();
        for (MockQuestionDto question : questions) {
            if (question == null) continue;
            String part = requireText(question.part(), 16, "question part");
            String text = requireText(question.question(), 4000, "question text");
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("part", part);
            map.put("question", text);
            if (question.cue_card() != null) map.put("cue_card", question.cue_card());
            result.add(map);
        }
        return result;
    }

    private static List<Map<String, Object>> toAnswerMaps(List<MockAnswerDto> answers) {
        if (answers == null) return new ArrayList<>();
        List<Map<String, Object>> result = new ArrayList<>();
        for (MockAnswerDto answer : answers) {
            if (answer == null) continue;
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("question", answer.question() == null ? "" : answer.question().trim());
            map.put("part", answer.part() == null ? "" : answer.part().trim());
            map.put("job_id", answer.job_id());
            result.add(map);
        }
        return result;
    }

    static MockSessionResponse toResponse(MockSession session) {
        return new MockSessionResponse(
                session.getId(),
                session.getClientRef(),
                session.getMode(),
                session.getStatus(),
                toQuestionDtos(session.getQuestions()),
                toAnswerDtos(session.getAnswers()),
                session.getCreatedAt(),
                session.getUpdatedAt());
    }

    private static List<MockQuestionDto> toQuestionDtos(List<Map<String, Object>> maps) {
        if (maps == null) return List.of();
        List<MockQuestionDto> result = new ArrayList<>();
        for (Map<String, Object> map : maps) {
            if (map == null) continue;
            result.add(new MockQuestionDto(
                    stringValue(map.get("part")),
                    stringValue(map.get("question")),
                    booleanValue(map.get("cue_card"))));
        }
        return result;
    }

    private static List<MockAnswerDto> toAnswerDtos(List<Map<String, Object>> maps) {
        if (maps == null) return List.of();
        List<MockAnswerDto> result = new ArrayList<>();
        for (Map<String, Object> map : maps) {
            if (map == null) continue;
            result.add(new MockAnswerDto(
                    stringValue(map.get("question")),
                    stringValue(map.get("part")),
                    stringValue(map.get("job_id"))));
        }
        return result;
    }

    private static String stringValue(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private static Boolean booleanValue(Object value) {
        if (value instanceof Boolean bool) return bool;
        return value == null ? null : Boolean.valueOf(String.valueOf(value));
    }

    private static String requireText(String value, int maxLength, String field) {
        if (value == null || value.isBlank()) throw badRequest(field + " is required.");
        String normalized = value.trim();
        if (normalized.length() > maxLength) throw badRequest(field + " is too long.");
        return normalized;
    }

    private static String normalizeRef(String clientRef) {
        if (clientRef == null || clientRef.isBlank()) return null;
        String normalized = clientRef.trim();
        if (normalized.length() > 128) throw badRequest("client_ref is too long.");
        return normalized;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
}
