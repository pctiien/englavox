package com.ielts.speaking.learner.profile.controller;

import com.ielts.speaking.learner.profile.dto.LearnerProfileResponse;
import com.ielts.speaking.learner.profile.dto.LearnerProfileUpdateRequest;
import com.ielts.speaking.learner.profile.entity.LearnerProfile;
import com.ielts.speaking.learner.profile.service.LearnerProfileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner", description = "Learner profile, goals and durable learning data")
@RestController
@RequestMapping("/api/v1/learner/profile")
public class LearnerProfileController {

    private final LearnerProfileService profileService;

    public LearnerProfileController(LearnerProfileService profileService) {
        this.profileService = profileService;
    }

    @Operation(summary = "Get my learner profile and goals")
    @GetMapping
    public ResponseEntity<LearnerProfileResponse> get(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(profileService.getProfile(userId));
    }

    @Operation(summary = "Replace my learner profile and goals")
    @PutMapping
    public ResponseEntity<LearnerProfileResponse> update(
            @AuthenticationPrincipal UUID userId,
            @RequestBody LearnerProfileUpdateRequest request
    ) {
        return ResponseEntity.ok(profileService.updateProfile(userId, request));
    }
}
