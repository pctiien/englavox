package com.ielts.speaking.learner.importer.controller;

import com.ielts.speaking.learner.importer.dto.LegacyImportRequest;
import com.ielts.speaking.learner.importer.dto.LegacyImportResponse;
import com.ielts.speaking.learner.importer.service.LegacyImportService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Import", description = "Idempotent import of legacy localStorage data")
@RestController
@RequestMapping("/api/v1/learner/import")
public class LegacyImportController {

    private final LegacyImportService service;

    public LegacyImportController(LegacyImportService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<LegacyImportResponse> importLegacy(
            @AuthenticationPrincipal UUID userId,
            @RequestBody LegacyImportRequest request
    ) {
        return ResponseEntity.ok(service.importLegacy(userId, request));
    }
}
