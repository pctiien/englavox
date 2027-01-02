package com.ielts.speaking.learner.mistake.controller;

import com.ielts.speaking.learner.mistake.dto.OneFixResponse;
import com.ielts.speaking.learner.mistake.service.OneFixService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Mistakes", description = "Normalized speaking mistakes and one-fix recommendations")
@RestController
@RequestMapping("/api/v1/learner/mistakes")
public class MistakeController {

    private final OneFixService oneFixService;

    public MistakeController(OneFixService oneFixService) {
        this.oneFixService = oneFixService;
    }

    @GetMapping("/one-fix")
    public ResponseEntity<OneFixResponse> oneFix(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("source_job_id") UUID sourceJobId
    ) {
        return ResponseEntity.ok(oneFixService.recommend(userId, sourceJobId));
    }
}
