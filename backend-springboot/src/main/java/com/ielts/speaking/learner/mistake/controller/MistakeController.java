package com.ielts.speaking.learner.mistake.controller;

import com.ielts.speaking.learner.mistake.dto.OneFixResponse;
import com.ielts.speaking.learner.mistake.dto.MistakeListResponse;
import com.ielts.speaking.learner.mistake.dto.MistakeResponse;
import com.ielts.speaking.learner.mistake.dto.UpdateMistakeStatusRequest;
import com.ielts.speaking.learner.mistake.service.MistakeBankService;
import com.ielts.speaking.learner.mistake.service.MistakeBackfillService;
import com.ielts.speaking.learner.mistake.service.OneFixService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Mistakes", description = "Normalized speaking mistakes and one-fix recommendations")
@RestController
@RequestMapping("/api/v1/learner/mistakes")
public class MistakeController {

    private final OneFixService oneFixService;
    private final MistakeBankService mistakeBankService;
    private final MistakeBackfillService backfillService;

    public MistakeController(
            OneFixService oneFixService,
            MistakeBankService mistakeBankService,
            MistakeBackfillService backfillService
    ) {
        this.oneFixService = oneFixService;
        this.mistakeBankService = mistakeBankService;
        this.backfillService = backfillService;
    }

    @GetMapping("/one-fix")
    public ResponseEntity<OneFixResponse> oneFix(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("source_job_id") UUID sourceJobId
    ) {
        backfillService.backfillSource(userId, sourceJobId);
        return ResponseEntity.ok(oneFixService.recommend(userId, sourceJobId));
    }

    @GetMapping
    public ResponseEntity<MistakeListResponse> list(
            @AuthenticationPrincipal UUID userId,
            @RequestParam(value = "type", required = false) String type,
            @RequestParam(value = "status", defaultValue = "open") String status,
            @RequestParam(value = "from", required = false) Instant from,
            @RequestParam(value = "to", required = false) Instant to
    ) {
        backfillService.backfillUser(userId, 20);
        return ResponseEntity.ok(mistakeBankService.list(userId, type, status, from, to));
    }

    @PatchMapping("/{mistakeId}")
    public ResponseEntity<MistakeResponse> updateStatus(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID mistakeId,
            @RequestBody UpdateMistakeStatusRequest request
    ) {
        return ResponseEntity.ok(mistakeBankService.updateStatus(userId, mistakeId, request));
    }
}
