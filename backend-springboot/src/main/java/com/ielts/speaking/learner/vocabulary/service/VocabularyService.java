package com.ielts.speaking.learner.vocabulary.service;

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
import com.ielts.speaking.learner.vocabulary.repository.FlashcardReviewRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabEntryRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabNotebookRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class VocabularyService {

    private static final Set<String> SOURCES = Set.of("corrected", "upgraded", "manual");

    private final VocabNotebookRepository notebookRepository;
    private final VocabEntryRepository entryRepository;
    private final FlashcardReviewRepository reviewRepository;

    public VocabularyService(
            VocabNotebookRepository notebookRepository,
            VocabEntryRepository entryRepository,
            FlashcardReviewRepository reviewRepository
    ) {
        this.notebookRepository = notebookRepository;
        this.entryRepository = entryRepository;
        this.reviewRepository = reviewRepository;
    }

    @Transactional(readOnly = true)
    public VocabularyStateResponse getState(UUID userId) {
        return new VocabularyStateResponse(
                notebookRepository.findByUserIdOrderByCreatedAtAsc(userId).stream()
                        .map(VocabularyService::toResponse)
                        .toList(),
                entryRepository.findByUserIdOrderByCreatedAtAsc(userId).stream()
                        .map(VocabularyService::toResponse)
                        .toList(),
                reviewRepository.findByUserId(userId).stream()
                        .map(VocabularyService::toResponse)
                        .toList());
    }

    @Transactional
    public VocabNotebookResponse createNotebook(UUID userId, CreateVocabNotebookRequest request) {
        if (request == null || request.name() == null || request.name().isBlank()) {
            throw badRequest("Notebook name is required.");
        }
        String name = request.name().trim();
        if (name.length() > 255) {
            throw badRequest("Notebook name is too long.");
        }
        if (request.id() != null) {
            var existing = notebookRepository.findById(request.id());
            if (existing.isPresent()) {
                if (!userId.equals(existing.get().getUserId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Notebook id is already in use.");
                }
                return toResponse(existing.get());
            }
        }
        Instant now = Instant.now();
        VocabNotebook notebook = new VocabNotebook();
        notebook.setId(request.id() == null ? UUID.randomUUID() : request.id());
        notebook.setUserId(userId);
        notebook.setName(name);
        notebook.setAiSuggested(Boolean.TRUE.equals(request.ai_suggested()));
        notebook.setCreatedAt(now);
        notebook.setUpdatedAt(now);
        return toResponse(notebookRepository.save(notebook));
    }

    @Transactional
    public void deleteNotebook(UUID userId, UUID notebookId) {
        VocabNotebook notebook = notebookRepository.findByIdAndUserId(notebookId, userId)
                .orElseThrow(() -> notFound("Notebook not found."));
        notebookRepository.delete(notebook);
    }

    @Transactional
    public VocabEntryResponse createEntry(UUID userId, CreateVocabEntryRequest request) {
        if (request == null || request.notebook_id() == null) {
            throw badRequest("notebook_id is required.");
        }
        if (request.phrase() == null || request.phrase().isBlank()) {
            throw badRequest("phrase is required.");
        }
        String source = normalizeSource(request.source());
        if (request.id() != null) {
            var existing = entryRepository.findById(request.id());
            if (existing.isPresent()) {
                if (!userId.equals(existing.get().getUserId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "Vocabulary entry id is already in use.");
                }
                return toResponse(existing.get());
            }
        }
        notebookRepository.findByIdAndUserId(request.notebook_id(), userId)
                .orElseThrow(() -> notFound("Notebook not found."));
        Instant now = Instant.now();
        VocabEntry entry = new VocabEntry();
        entry.setId(request.id() == null ? UUID.randomUUID() : request.id());
        entry.setUserId(userId);
        entry.setNotebookId(request.notebook_id());
        entry.setPhrase(request.phrase().trim());
        entry.setMeaning(blankToNull(request.meaning()));
        entry.setIpa(blankToNull(request.ipa()));
        entry.setSource(source);
        entry.setQuestion(blankToNull(request.question()));
        entry.setCreatedAt(now);
        entry.setUpdatedAt(now);
        return toResponse(entryRepository.save(entry));
    }

    @Transactional
    public void deleteEntry(UUID userId, UUID entryId) {
        VocabEntry entry = entryRepository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> notFound("Vocabulary entry not found."));
        entryRepository.delete(entry);
    }

    @Transactional
    public FlashcardReviewResponse reviewEntry(UUID userId, UUID entryId, ReviewVocabEntryRequest request) {
        if (request == null || request.known() == null) {
            throw badRequest("known is required.");
        }
        entryRepository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> notFound("Vocabulary entry not found."));
        Instant now = Instant.now();
        FlashcardReview review = reviewRepository.findByEntryIdAndUserId(entryId, userId)
                .orElseGet(() -> {
                    FlashcardReview created = new FlashcardReview();
                    created.setEntryId(entryId);
                    created.setUserId(userId);
                    created.setKnown(0);
                    created.setAgain(0);
                    created.setStreak(0);
                    return created;
                });
        boolean known = request.known();
        int streak = known ? (review.getStreak() == null ? 0 : review.getStreak()) + 1 : 0;
        int intervalDays = known ? (streak >= 3 ? 7 : 3) : 1;
        review.setKnown((review.getKnown() == null ? 0 : review.getKnown()) + (known ? 1 : 0));
        review.setAgain((review.getAgain() == null ? 0 : review.getAgain()) + (known ? 0 : 1));
        review.setStreak(streak);
        review.setLastReviewedAt(now);
        review.setDueAt(now.plus(intervalDays, ChronoUnit.DAYS));
        review.setUpdatedAt(now);
        return toResponse(reviewRepository.save(review));
    }

    static VocabNotebookResponse toResponse(VocabNotebook notebook) {
        return new VocabNotebookResponse(
                notebook.getId(),
                notebook.getName(),
                Boolean.TRUE.equals(notebook.getAiSuggested()),
                notebook.getClientRef(),
                notebook.getCreatedAt(),
                notebook.getUpdatedAt());
    }

    static VocabEntryResponse toResponse(VocabEntry entry) {
        return new VocabEntryResponse(
                entry.getId(),
                entry.getNotebookId(),
                entry.getPhrase(),
                entry.getMeaning(),
                entry.getIpa(),
                entry.getSource(),
                entry.getQuestion(),
                entry.getClientRef(),
                entry.getCreatedAt(),
                entry.getUpdatedAt());
    }

    static FlashcardReviewResponse toResponse(FlashcardReview review) {
        return new FlashcardReviewResponse(
                review.getEntryId(),
                review.getKnown() == null ? 0 : review.getKnown(),
                review.getAgain() == null ? 0 : review.getAgain(),
                review.getStreak() == null ? 0 : review.getStreak(),
                review.getLastReviewedAt(),
                review.getDueAt());
    }

    public static String normalizeSource(String source) {
        if (source == null || source.isBlank()) return "manual";
        String normalized = source.trim().toLowerCase();
        if (!SOURCES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported vocabulary source.");
        }
        return normalized;
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }
}
