package com.ielts.speaking.roleplay.controller;

import com.ielts.speaking.roleplay.dto.RoleplayReplyResponse;
import com.ielts.speaking.roleplay.dto.RoleplayRequest;
import com.ielts.speaking.roleplay.dto.RoleplayScenarioResponse;
import com.ielts.speaking.roleplay.service.RoleplayScenarioCatalog;
import com.ielts.speaking.roleplay.service.RoleplayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;
import java.util.List;

/**
 * Legacy live-roleplay runtime: serves scenario cards and generates AI replies.
 * Transcript durability is owned by {@code RoleplaySessionController} under
 * {@code /api/v1/learner/roleplay/sessions}; this controller remains stateless.
 */
@Tag(name = "Roleplay", description = "Live AI Roleplay conversational replies")
@RestController
@RequestMapping("/api/v1/roleplay")
public class RoleplayController {

    private final RoleplayService roleplayService;
    private final RoleplayScenarioCatalog scenarioCatalog;

    public RoleplayController(RoleplayService roleplayService, RoleplayScenarioCatalog scenarioCatalog) {
        this.roleplayService = roleplayService;
        this.scenarioCatalog = scenarioCatalog;
    }

    @Operation(summary = "List available Live AI Roleplay scenarios",
            description = "Authenticated endpoint. Returns the scenario catalogue loaded from the roleplay JSON config; "
                    + "internal prompt fields are not exposed.")
    @GetMapping("/scenarios")
    public ResponseEntity<List<RoleplayScenarioResponse>> scenarios() {
        List<RoleplayScenarioResponse> items = scenarioCatalog.all().stream()
                .map(scenario -> new RoleplayScenarioResponse(
                        scenario.id(),
                        scenario.category(),
                        scenario.title(),
                        scenario.subtitle(),
                        scenario.level(),
                        scenario.levels(),
                        scenario.opening(),
                        scenario.placeholder(),
                        scenario.hints()))
                .toList();
        return ResponseEntity.ok(items);
    }

    @Operation(summary = "Generate the next Live AI Roleplay reply",
            description = "Authenticated endpoint. Accepts a scenario id and the conversation history "
                    + "(assistant opening + user/assistant turns), plus an optional CEFR level from the "
                    + "scenario's levels list (blank uses the scenario default). Returns one AI-generated English reply. "
                    + "Free and trial users get 2 roleplay turns per Vietnam day (Pro is unlimited); "
                    + "roleplay uses its own counter and never consumes the daily speaking grading quota.")
    @PostMapping("/reply")
    public ResponseEntity<RoleplayReplyResponse> reply(
            @AuthenticationPrincipal UUID userId,
            @RequestBody RoleplayRequest request
    ) {
        return ResponseEntity.ok(roleplayService.reply(userId, request));
    }
}
