package com.ielts.speaking.controller;

import com.ielts.speaking.dto.RoleplayReplyResponse;
import com.ielts.speaking.dto.RoleplayRequest;
import com.ielts.speaking.service.RoleplayService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@Tag(name = "Roleplay", description = "Live AI Roleplay conversational replies")
@RestController
@RequestMapping("/api/v1/roleplay")
public class RoleplayController {

    private final RoleplayService roleplayService;

    public RoleplayController(RoleplayService roleplayService) {
        this.roleplayService = roleplayService;
    }

    @Operation(summary = "Generate the next Live AI Roleplay reply",
            description = "Authenticated endpoint. Accepts a scenario id and the conversation history "
                    + "(assistant opening + user/assistant turns). Returns one AI-generated English reply. "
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
