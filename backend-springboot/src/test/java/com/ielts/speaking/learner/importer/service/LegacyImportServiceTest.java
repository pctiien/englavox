package com.ielts.speaking.learner.importer.service;

import com.ielts.speaking.learner.importer.dto.LegacyEntryImport;
import com.ielts.speaking.learner.importer.dto.LegacyImportRequest;
import com.ielts.speaking.learner.importer.dto.LegacyImportResponse;
import com.ielts.speaking.learner.importer.dto.LegacyNotebookImport;
import com.ielts.speaking.learner.importer.dto.LegacyReviewImport;
import com.ielts.speaking.learner.importer.dto.LegacyVocabularyImport;
import com.ielts.speaking.learner.mock.dto.MockAnswerDto;
import com.ielts.speaking.learner.mock.dto.MockQuestionDto;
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
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class LegacyImportServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final Instant NOW = Instant.parse("2027-01-01T10:00:00Z");

    private VocabNotebookRepository notebookRepository;
    private VocabEntryRepository entryRepository;
    private FlashcardReviewRepository reviewRepository;
    private MockSessionRepository mockSessionRepository;
    private MockSessionService mockSessionService;
    private LegacyImportService service;

    @BeforeEach
    void setUp() {
        notebookRepository = Mockito.mock(VocabNotebookRepository.class);
        entryRepository = Mockito.mock(VocabEntryRepository.class);
        reviewRepository = Mockito.mock(FlashcardReviewRepository.class);
        mockSessionRepository = Mockito.mock(MockSessionRepository.class);
        mockSessionService = Mockito.mock(MockSessionService.class);
        service = new LegacyImportService(
                notebookRepository, entryRepository, reviewRepository, mockSessionRepository, mockSessionService);
        when(notebookRepository.save(any(VocabNotebook.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(entryRepository.save(any(VocabEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(reviewRepository.save(any(FlashcardReview.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(notebookRepository.findByUserIdOrderByCreatedAtAsc(USER_ID)).thenReturn(List.of());
        when(entryRepository.findByUserIdOrderByCreatedAtAsc(USER_ID)).thenReturn(List.of());
        when(reviewRepository.findByUserId(USER_ID)).thenReturn(List.of());
        when(mockSessionRepository.findByUserIdAndClientRef(USER_ID, "mock-local")).thenReturn(Optional.empty());
    }

    @Test
    void importsLegacyVocabularyReviewsAndMockSessionOnce() {
        LegacyImportRequest request = new LegacyImportRequest(
                new LegacyVocabularyImport(
                        List.of(new LegacyNotebookImport("nb-local", "Saved", false, NOW)),
                        List.of(new LegacyEntryImport("ve-local", "nb-local", "a golden opportunity",
                                "cơ hội vàng", null, "corrected", "Q", NOW)),
                        List.of(new LegacyReviewImport("ve-local", 1, 0, 1, NOW, NOW.plusSeconds(86400)))),
                List.of(mockSession()));

        LegacyImportResponse response = service.importLegacy(USER_ID, request);

        assertEquals(1, response.notebooks_imported());
        assertEquals(1, response.entries_imported());
        assertEquals(1, response.reviews_imported());
        assertEquals(1, response.mock_sessions_imported());
        assertEquals(0, response.skipped());
        verify(mockSessionService).save(eq(USER_ID), any(MockSessionRequest.class));
    }

    @Test
    void skipsItemsThatWereAlreadyImported() {
        VocabNotebook notebook = new VocabNotebook();
        notebook.setId(UUID.randomUUID());
        notebook.setUserId(USER_ID);
        notebook.setClientRef("nb-local");
        notebook.setName("Saved");
        VocabEntry entry = new VocabEntry();
        entry.setId(UUID.randomUUID());
        entry.setUserId(USER_ID);
        entry.setNotebookId(notebook.getId());
        entry.setClientRef("ve-local");
        entry.setPhrase("a golden opportunity");
        FlashcardReview review = new FlashcardReview();
        review.setEntryId(entry.getId());
        review.setUserId(USER_ID);
        when(notebookRepository.findByUserIdOrderByCreatedAtAsc(USER_ID)).thenReturn(List.of(notebook));
        when(entryRepository.findByUserIdOrderByCreatedAtAsc(USER_ID)).thenReturn(List.of(entry));
        when(reviewRepository.findByUserId(USER_ID)).thenReturn(List.of(review));
        when(mockSessionRepository.findByUserIdAndClientRef(USER_ID, "mock-local"))
                .thenReturn(Optional.of(new MockSession()));
        LegacyImportRequest request = new LegacyImportRequest(
                new LegacyVocabularyImport(
                        List.of(new LegacyNotebookImport("nb-local", "Saved", false, NOW)),
                        List.of(new LegacyEntryImport("ve-local", "nb-local", "a golden opportunity",
                                null, null, "manual", null, NOW)),
                        List.of(new LegacyReviewImport("ve-local", 1, 0, 1, NOW, NOW))),
                List.of(mockSession()));

        LegacyImportResponse response = service.importLegacy(USER_ID, request);

        assertEquals(0, response.notebooks_imported());
        assertEquals(0, response.entries_imported());
        assertEquals(0, response.reviews_imported());
        assertEquals(0, response.mock_sessions_imported());
        assertEquals(4, response.skipped());
        verify(notebookRepository, never()).save(any(VocabNotebook.class));
        verify(entryRepository, never()).save(any(VocabEntry.class));
        verify(mockSessionService, never()).save(any(UUID.class), any(MockSessionRequest.class));
    }

    @Test
    void rejectsAnEntryThatReferencesAnUnknownNotebook() {
        LegacyImportRequest request = new LegacyImportRequest(
                new LegacyVocabularyImport(
                        List.of(),
                        List.of(new LegacyEntryImport("ve-local", "missing", "phrase",
                                null, null, "manual", null, NOW)),
                        List.of()),
                List.of());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.importLegacy(USER_ID, request));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    private MockSessionRequest mockSession() {
        return new MockSessionRequest(
                "mock-local", "full", "completed",
                List.of(new MockQuestionDto("Part 1", "Why music?", null)),
                List.of(new MockAnswerDto("Why music?", "Part 1", null)),
                NOW);
    }
}
