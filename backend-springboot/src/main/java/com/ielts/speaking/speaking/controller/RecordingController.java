package com.ielts.speaking.speaking.controller;

import com.ielts.speaking.speaking.dto.SpeakingRecordingResponse;
import com.ielts.speaking.speaking.service.RecordingService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Speaking Recordings", description = "Voice recordings owned by the learner")
@RestController
@RequestMapping("/api/v1/speaking/recordings")
public class RecordingController {

    private final RecordingService service;

    public RecordingController(RecordingService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<SpeakingRecordingResponse>> list(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(service.list(userId));
    }

    @DeleteMapping("/{submissionId}/audio")
    public ResponseEntity<Void> deleteAudio(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID submissionId
    ) {
        service.deleteAudio(userId, submissionId);
        return ResponseEntity.noContent().build();
    }
}
