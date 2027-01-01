package com.ielts.speaking.speaking.controller;

import com.ielts.speaking.speaking.service.InternalCallbackService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;
import java.util.UUID;

@Tag(name = "Internal Callback", description = "AI worker grading callback endpoint")
@RestController
@RequestMapping("/api/v1/internal/submissions")
public class InternalCallbackController {

    private final InternalCallbackService callbackService;
    private final String internalApiKey;

    public InternalCallbackController(
            InternalCallbackService callbackService,
            @Value("${app.internal.api-key}") String internalApiKey
    ) {
        this.callbackService = callbackService;
        this.internalApiKey = internalApiKey;
    }

    @Operation(summary = "Worker grading callback",
            description = "Authenticated via X-Internal-Api-Key header. Persists grading results on "
                    + "COMPLETED or atomically locks refund and refunds quota/credit on FAILED.")
    @SecurityRequirements
    @PostMapping("/{jobId}/callback")
    public Map<String, Object> handleCallback(
            @RequestHeader("X-Internal-Api-Key") String apiKey,
            @PathVariable UUID jobId,
            @RequestBody Map<String, Object> payload
    ) {
        if (internalApiKey == null || !internalApiKey.equals(apiKey)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid internal API key.");
        }
        callbackService.processCallback(jobId, payload);
        return Map.of("status", "acknowledged");
    }
}
