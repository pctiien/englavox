package com.ielts.speaking.learner.vocabulary.controller;

import com.ielts.speaking.learner.vocabulary.dto.CreateVocabEntryRequest;
import com.ielts.speaking.learner.vocabulary.dto.CreateVocabNotebookRequest;
import com.ielts.speaking.learner.vocabulary.dto.FlashcardReviewResponse;
import com.ielts.speaking.learner.vocabulary.dto.ReviewVocabEntryRequest;
import com.ielts.speaking.learner.vocabulary.dto.VocabEntryResponse;
import com.ielts.speaking.learner.vocabulary.dto.VocabNotebookResponse;
import com.ielts.speaking.learner.vocabulary.dto.VocabularyStateResponse;
import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import com.ielts.speaking.learner.vocabulary.service.VocabularyService;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Learner Vocabulary", description = "Learner vocabulary notebooks, phrases and SRS state")
@RestController
@RequestMapping("/api/v1/learner/vocabulary")
public class VocabularyController {

    private final VocabularyService service;

    public VocabularyController(VocabularyService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<VocabularyStateResponse> state(@AuthenticationPrincipal UUID userId) {
        return ResponseEntity.ok(service.getState(userId));
    }

    @PostMapping("/notebooks")
    public ResponseEntity<VocabNotebookResponse> createNotebook(
            @AuthenticationPrincipal UUID userId,
            @RequestBody CreateVocabNotebookRequest request
    ) {
        return ResponseEntity.ok(service.createNotebook(userId, request));
    }

    @DeleteMapping("/notebooks/{notebookId}")
    public ResponseEntity<Void> deleteNotebook(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID notebookId
    ) {
        service.deleteNotebook(userId, notebookId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/entries")
    public ResponseEntity<VocabEntryResponse> createEntry(
            @AuthenticationPrincipal UUID userId,
            @RequestBody CreateVocabEntryRequest request
    ) {
        return ResponseEntity.ok(service.createEntry(userId, request));
    }

    @DeleteMapping("/entries/{entryId}")
    public ResponseEntity<Void> deleteEntry(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID entryId
    ) {
        service.deleteEntry(userId, entryId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/entries/{entryId}/review")
    public ResponseEntity<FlashcardReviewResponse> reviewEntry(
            @AuthenticationPrincipal UUID userId,
            @PathVariable UUID entryId,
            @RequestBody ReviewVocabEntryRequest request
    ) {
        return ResponseEntity.ok(service.reviewEntry(userId, entryId, request));
    }
}
