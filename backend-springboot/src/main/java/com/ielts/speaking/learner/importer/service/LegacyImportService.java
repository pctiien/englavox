package com.ielts.speaking.learner.importer.service;

import com.ielts.speaking.learner.importer.dto.LegacyEntryImport;
import com.ielts.speaking.learner.importer.dto.LegacyImportRequest;
import com.ielts.speaking.learner.importer.dto.LegacyImportResponse;
import com.ielts.speaking.learner.importer.dto.LegacyNotebookImport;
import com.ielts.speaking.learner.importer.dto.LegacyReviewImport;
import com.ielts.speaking.learner.importer.dto.LegacyVocabularyImport;
import com.ielts.speaking.learner.mock.dto.MockSessionRequest;
import com.ielts.speaking.learner.mock.entity.MockSession;
import com.ielts.speaking.learner.mock.repository.MockSessionRepository;
import com.ielts.speaking.learner.mock.service.MockSessionService;
import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import com.ielts.speaking.learner.vocabulary.repository.FlashcardReviewRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabEntryRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabNotebookRepository;
import com.ielts.speaking.learner.vocabulary.service.VocabularyService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LegacyImportService {

    private static final int MAX_NOTEBOOKS = 200;
    private static final int MAX_ENTRIES = 2000;
    private static final int MAX_REVIEWS = 2000;
    private static final int MAX_MOCK_SESSIONS = 200;

    private final VocabNotebookRepository notebookRepository;
    private final VocabEntryRepository entryRepository;
    private final FlashcardReviewRepository reviewRepository;
    private final MockSessionRepository mockSessionRepository;
    private final MockSessionService mockSessionService;

    public LegacyImportService(
            VocabNotebookRepository notebookRepository,
            VocabEntryRepository entryRepository,
            FlashcardReviewRepository reviewRepository,
            MockSessionRepository mockSessionRepository,
            MockSessionService mockSessionService
    ) {
        this.notebookRepository = notebookRepository;
        this.entryRepository = entryRepository;
        this.reviewRepository = reviewRepository;
        this.mockSessionRepository = mockSessionRepository;
        this.mockSessionService = mockSessionService;
    }

    @Transactional
    public LegacyImportResponse importLegacy(UUID userId, LegacyImportRequest request) {
        if (request == null) throw badRequest("Import payload is required.");
        LegacyVocabularyImport vocabulary = request.vocabulary();
        List<LegacyNotebookImport> notebooks =
                vocabulary == null || vocabulary.notebooks() == null ? List.of() : vocabulary.notebooks();
        List<LegacyEntryImport> entries =
                vocabulary == null || vocabulary.entries() == null ? List.of() : vocabulary.entries();
        List<LegacyReviewImport> reviews =
                vocabulary == null || vocabulary.reviews() == null ? List.of() : vocabulary.reviews();
        List<MockSessionRequest> mockSessions =
                request.mock_sessions() == null ? List.of() : request.mock_sessions();
        if (notebooks.size() > MAX_NOTEBOOKS || entries.size() > MAX_ENTRIES
                || reviews.size() > MAX_REVIEWS || mockSessions.size() > MAX_MOCK_SESSIONS) {
            throw badRequest("Import payload exceeds the allowed size.");
        }

        Instant now = Instant.now();
        int skipped = 0;
        int importedNotebooks = 0;
        int importedEntries = 0;
        int importedReviews = 0;
        int importedMocks = 0;

        Map<String, VocabNotebook> notebooksByClient = new HashMap<>();
        for (VocabNotebook notebook : notebookRepository.findByUserIdOrderByCreatedAtAsc(userId)) {
            if (notebook.getClientRef() != null) notebooksByClient.put(notebook.getClientRef(), notebook);
        }
        for (LegacyNotebookImport input : notebooks) {
            if (input == null) continue;
            String clientId = requireClientId(input.client_id(), "notebook");
            if (notebooksByClient.containsKey(clientId)) {
                skipped++;
                continue;
            }
            String name = requireText(input.name(), 255, "notebook name");
            VocabNotebook notebook = new VocabNotebook();
            notebook.setId(UUID.randomUUID());
            notebook.setUserId(userId);
            notebook.setClientRef(clientId);
            notebook.setName(name);
            notebook.setAiSuggested(Boolean.TRUE.equals(input.ai_suggested()));
            notebook.setCreatedAt(input.created_at() == null ? now : input.created_at());
            notebook.setUpdatedAt(now);
            notebooksByClient.put(clientId, notebookRepository.save(notebook));
            importedNotebooks++;
        }

        Map<String, VocabEntry> entriesByClient = new HashMap<>();
        for (VocabEntry entry : entryRepository.findByUserIdOrderByCreatedAtAsc(userId)) {
            if (entry.getClientRef() != null) entriesByClient.put(entry.getClientRef(), entry);
        }
        for (LegacyEntryImport input : entries) {
            if (input == null) continue;
            String clientId = requireClientId(input.client_id(), "vocabulary entry");
            if (entriesByClient.containsKey(clientId)) {
                skipped++;
                continue;
            }
            String notebookClientId = requireText(input.client_notebook_id(), 128, "entry notebook reference");
            VocabNotebook notebook = notebooksByClient.get(notebookClientId);
            if (notebook == null) {
                throw badRequest("Vocabulary entry references an unknown notebook.");
            }
            VocabEntry entry = new VocabEntry();
            entry.setId(UUID.randomUUID());
            entry.setUserId(userId);
            entry.setNotebookId(notebook.getId());
            entry.setClientRef(clientId);
            entry.setPhrase(requireText(input.phrase(), 4000, "phrase"));
            entry.setMeaning(optionalText(input.meaning()));
            entry.setIpa(optionalText(input.ipa()));
            entry.setSource(VocabularyService.normalizeSource(input.source()));
            entry.setQuestion(optionalText(input.question()));
            entry.setCreatedAt(input.created_at() == null ? now : input.created_at());
            entry.setUpdatedAt(now);
            entriesByClient.put(clientId, entryRepository.save(entry));
            importedEntries++;
        }

        Map<UUID, FlashcardReview> reviewsByEntry = new HashMap<>();
        for (FlashcardReview review : reviewRepository.findByUserId(userId)) {
            reviewsByEntry.put(review.getEntryId(), review);
        }
        for (LegacyReviewImport input : reviews) {
            if (input == null) continue;
            String entryClientId = requireText(input.client_entry_id(), 128, "review entry reference");
            VocabEntry entry = entriesByClient.get(entryClientId);
            if (entry == null) {
                throw badRequest("Vocabulary review references an unknown entry.");
            }
            if (reviewsByEntry.containsKey(entry.getId())) {
                skipped++;
                continue;
            }
            Instant lastReviewedAt = input.last_reviewed_at() == null
                    ? now
                    : input.last_reviewed_at();
            FlashcardReview review = new FlashcardReview();
            review.setEntryId(entry.getId());
            review.setUserId(userId);
            review.setKnown(nonNegative(input.known()));
            review.setAgain(nonNegative(input.again()));
            review.setStreak(nonNegative(input.streak()));
            review.setLastReviewedAt(lastReviewedAt);
            review.setDueAt(input.due_at() == null ? now.plus(1, ChronoUnit.DAYS) : input.due_at());
            review.setUpdatedAt(now);
            reviewRepository.save(review);
            importedReviews++;
        }

        for (MockSessionRequest input : mockSessions) {
            if (input == null) continue;
            String clientRef = requireText(input.client_ref(), 128, "mock client_ref");
            if (mockSessionRepository.findByUserIdAndClientRef(userId, clientRef).isPresent()) {
                skipped++;
                continue;
            }
            mockSessionService.save(userId, input);
            importedMocks++;
        }

        return new LegacyImportResponse(
                importedNotebooks, importedEntries, importedReviews, importedMocks, skipped);
    }

    private static int nonNegative(Integer value) {
        return value == null || value < 0 ? 0 : value;
    }

    private static String requireClientId(String value, String field) {
        return requireText(value, 128, field + " client_id");
    }

    private static String requireText(String value, int maxLength, String field) {
        if (value == null || value.isBlank()) throw badRequest(field + " is required.");
        String normalized = value.trim();
        if (normalized.length() > maxLength) throw badRequest(field + " is too long.");
        return normalized;
    }

    private static String optionalText(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
