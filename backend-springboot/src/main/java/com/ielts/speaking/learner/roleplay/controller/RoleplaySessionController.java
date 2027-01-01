package com.ielts.speaking.learner.roleplay.controller;

import com.ielts.speaking.learner.roleplay.dto.RoleplayMessageRequest;
import com.ielts.speaking.learner.roleplay.dto.RoleplayMessageResponse;
import com.ielts.speaking.learner.roleplay.dto.RoleplaySessionCreateRequest;
import com.ielts.speaking.learner.roleplay.dto.RoleplaySessionDetailResponse;
import com.ielts.speaking.learner.roleplay.dto.RoleplaySessionResponse;
import com.ielts.speaking.learner.roleplay.entity.RoleplayMessage;
import com.ielts.speaking.learner.roleplay.entity.RoleplaySession;
import com.ielts.speaking.learner.roleplay.service.RoleplaySessionService;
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

/**
 * Learner-owned, text-only roleplay transcript persistence.
 *
 * <p>This is intentionally separate from the legacy {@code /api/v1/roleplay} controller, which
 * generates AI replies and consumes roleplay quota. This controller stores and reads sessions
 * and messages only; it never calls the AI provider.</p>
 */
@Tag(name = "Learner Roleplay Sessions", description = "Durable roleplay transcripts")
@RestController
@RequestMapping("/api/v1/learner/roleplay/sessions")
public class RoleplaySessionController {

    private final RoleplaySessionService service;

    public RoleplaySessionController(RoleplaySessionService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<RoleplaySessionResponse>> list(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(service.list(userId));
    }

    @GetMapping("/{sessionId}")
    public ResponseEntity<RoleplaySessionDetailResponse> get(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID sessionId
    ) {
        return ResponseEntity.ok(service.get(userId, sessionId));
    }

    @PostMapping
    public ResponseEntity<RoleplaySessionResponse> create(
            @AuthenticationPrincipal UUID userId,
            @RequestBody RoleplaySessionCreateRequest request
    ) {
        return ResponseEntity.ok(service.create(userId, request));
    }

    @PostMapping("/{sessionId}/messages")
    public ResponseEntity<RoleplayMessageResponse> append(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID sessionId,
            @RequestBody RoleplayMessageRequest request
    ) {
        return ResponseEntity.ok(service.append(userId, sessionId, request));
    }

    @PostMapping("/{sessionId}/end")
    public ResponseEntity<RoleplaySessionResponse> end(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID sessionId
    ) {
        return ResponseEntity.ok(service.end(userId, sessionId));
    }

    @PostMapping("/{sessionId}/reopen")
    public ResponseEntity<RoleplaySessionDetailResponse> reopen(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID sessionId
    ) {
        return ResponseEntity.ok(service.reopen(userId, sessionId));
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
