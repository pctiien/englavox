package com.ielts.speaking.learner.events.controller;

import com.ielts.speaking.learner.events.dto.LearningEventBatchRequest;
import com.ielts.speaking.learner.events.dto.LearningEventBatchResponse;
import com.ielts.speaking.learner.events.entity.LearningEvent;
import com.ielts.speaking.learner.events.service.LearningEventService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Events", description = "Versioned product-event ingestion")
@RestController
@RequestMapping("/api/v1/learner/events")
public class LearningEventController {

    private final LearningEventService service;

    public LearningEventController(LearningEventService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<LearningEventBatchResponse> ingest(
            @AuthenticationPrincipal UUID userId,
            @RequestBody LearningEventBatchRequest request
    ) {
        return ResponseEntity.ok(service.ingest(userId, request));
    }
}
