package com.ielts.speaking.learner.mock.controller;

import com.ielts.speaking.learner.mock.dto.MockSessionRequest;
import com.ielts.speaking.learner.mock.dto.MockSessionResponse;
import com.ielts.speaking.learner.mock.entity.MockSession;
import com.ielts.speaking.learner.mock.service.MockSessionService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Mock Sessions", description = "Durable mock-test session metadata")
@RestController
@RequestMapping("/api/v1/learner/mock-sessions")
public class MockSessionController {

    private final MockSessionService service;

    public MockSessionController(MockSessionService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<MockSessionResponse>> list(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(service.list(userId));
    }

    @GetMapping("/{sessionId}")
    public ResponseEntity<MockSessionResponse> get(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID sessionId
    ) {
        return ResponseEntity.ok(service.get(userId, sessionId));
    }

    @PostMapping
    public ResponseEntity<MockSessionResponse> save(
            @AuthenticationPrincipal UUID userId,
            @RequestBody MockSessionRequest request
    ) {
        return ResponseEntity.ok(service.save(userId, request));
    }

    @DeleteMapping("/{sessionId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID sessionId
    ) {
        service.delete(userId, sessionId);
        return ResponseEntity.noContent().build();
    }
}
