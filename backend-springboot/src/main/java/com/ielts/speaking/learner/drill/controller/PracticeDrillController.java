package com.ielts.speaking.learner.drill.controller;

import com.ielts.speaking.learner.drill.dto.PracticeDrillResponse;
import com.ielts.speaking.learner.drill.service.PracticeDrillService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Practice Drills", description = "Type-specific drills for normalized mistakes")
@RestController
@RequestMapping("/api/v1/learner/practice-drills")
public class PracticeDrillController {

    private final PracticeDrillService service;

    public PracticeDrillController(PracticeDrillService service) {
        this.service = service;
    }

    @GetMapping("/{mistakeId}")
    public ResponseEntity<PracticeDrillResponse> get(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID mistakeId,
            @RequestParam(value = "set", required = false, defaultValue = "A") String set
    ) {
        return ResponseEntity.ok(service.get(userId, mistakeId, set));
    }
}
