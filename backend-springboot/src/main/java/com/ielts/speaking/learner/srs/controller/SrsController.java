package com.ielts.speaking.learner.srs.controller;

import com.ielts.speaking.learner.srs.dto.ReviewSrsCardRequest;
import com.ielts.speaking.learner.srs.dto.SrsQueueResponse;
import com.ielts.speaking.learner.srs.dto.SrsReviewResponse;
import com.ielts.speaking.learner.srs.service.SrsService;
import com.ielts.speaking.learner.mistake.service.MistakeBackfillService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner SRS", description = "Shared FSRS-5 due queue for mistakes and saved phrases")
@RestController
@RequestMapping("/api/v1/learner/srs")
public class SrsController {

    private final SrsService service;
    private final MistakeBackfillService backfillService;

    public SrsController(SrsService service, MistakeBackfillService backfillService) {
        this.service = service;
        this.backfillService = backfillService;
    }

    @GetMapping("/due")
    public ResponseEntity<SrsQueueResponse> due(
            @AuthenticationPrincipal UUID userId,
            @RequestParam(value = "source", required = false, defaultValue = "all") String source,
            @RequestParam(value = "mode", required = false, defaultValue = "due") String mode,
            @RequestParam(value = "limit", required = false, defaultValue = "50") Integer limit
    ) {
        backfillService.backfillUser(userId, 20);
        return ResponseEntity.ok(service.queue(userId, source, mode, limit));
    }

    @PostMapping("/reviews")
    public ResponseEntity<SrsReviewResponse> review(
            @AuthenticationPrincipal UUID userId,
            @RequestBody ReviewSrsCardRequest request
    ) {
        return ResponseEntity.ok(service.review(userId, request));
    }
}
