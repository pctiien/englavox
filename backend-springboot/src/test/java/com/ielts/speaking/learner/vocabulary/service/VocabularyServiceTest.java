package com.ielts.speaking.learner.vocabulary.service;

import com.ielts.speaking.learner.vocabulary.dto.CreateVocabEntryRequest;
import com.ielts.speaking.learner.vocabulary.dto.CreateVocabNotebookRequest;
import com.ielts.speaking.learner.vocabulary.dto.FlashcardReviewResponse;
import com.ielts.speaking.learner.vocabulary.dto.ReviewVocabEntryRequest;
import com.ielts.speaking.learner.vocabulary.dto.VocabEntryResponse;
import com.ielts.speaking.learner.vocabulary.dto.VocabNotebookResponse;
import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import com.ielts.speaking.learner.vocabulary.repository.FlashcardReviewRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabEntryRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabNotebookRepository;
import com.ielts.speaking.learner.srs.service.SrsService;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class VocabularyServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID NOTEBOOK_ID = UUID.fromString("11111111-1111-1111-1111-111111111111");
    private static final UUID ENTRY_ID = UUID.fromString("22222222-2222-2222-2222-222222222222");

    private VocabNotebookRepository notebookRepository;
    private VocabEntryRepository entryRepository;
    private FlashcardReviewRepository reviewRepository;
    private SrsService srsService;
    private VocabularyService service;

    @BeforeEach
    void setUp() {
        notebookRepository = Mockito.mock(VocabNotebookRepository.class);
        entryRepository = Mockito.mock(VocabEntryRepository.class);
        reviewRepository = Mockito.mock(FlashcardReviewRepository.class);
        srsService = Mockito.mock(SrsService.class);
        service = new VocabularyService(notebookRepository, entryRepository, reviewRepository, srsService);
        when(notebookRepository.save(any(VocabNotebook.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(entryRepository.save(any(VocabEntry.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(reviewRepository.save(any(FlashcardReview.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void createsNotebookWithServerIdAndTimestamp() {
        VocabNotebookResponse response = service.createNotebook(USER_ID,
                new CreateVocabNotebookRequest("  Work & study  ", true));

        assertNotNull(response.id());
        assertEquals("Work & study", response.name());
        assertTrue(response.ai_suggested());
        assertNotNull(response.created_at());
        assertNotNull(response.updated_at());
        verify(notebookRepository).save(any(VocabNotebook.class));
    }

    @Test
    void createsEntryOnlyForOwnedNotebookAndNormalizesSource() {
        when(notebookRepository.findByIdAndUserId(NOTEBOOK_ID, USER_ID)).thenReturn(Optional.of(new VocabNotebook()));

        VocabEntryResponse response = service.createEntry(USER_ID,
                new CreateVocabEntryRequest(NOTEBOOK_ID, "  a golden opportunity ", "cơ hội vàng", null,
                        "corrected", "I think it is a golden opportunity."));

        assertNotNull(response.id());
        assertEquals(NOTEBOOK_ID, response.notebook_id());
        assertEquals("a golden opportunity", response.phrase());
        assertEquals("corrected", response.source());
        assertNotNull(response.created_at());
    }

    @Test
    void legacyReviewDelegatesToFsrsAndKeepsTheResponseShape() {
        FlashcardReview existing = new FlashcardReview();
        existing.setEntryId(ENTRY_ID);
        existing.setUserId(USER_ID);
        existing.setKnown(2);
        existing.setAgain(1);
        existing.setStreak(3);
        existing.setReps(3);
        existing.setLapses(1);
        existing.setDifficulty(6.0);
        existing.setStability(18.0);
        existing.setScheduler("FSRS-5");
        existing.setLastRating(3);
        existing.setLastReviewedAt(Instant.now());
        existing.setDueAt(existing.getLastReviewedAt().plus(18, ChronoUnit.DAYS));
        when(srsService.reviewPhraseLegacy(USER_ID, ENTRY_ID, true)).thenReturn(existing);

        FlashcardReviewResponse response = service.reviewEntry(USER_ID, ENTRY_ID,
                new ReviewVocabEntryRequest(true));

        assertEquals(3, response.streak());
        assertEquals(2, response.known());
        assertEquals(1, response.again());
        assertEquals(18, ChronoUnit.DAYS.between(response.last_reviewed_at(), response.due_at()));
        assertEquals("FSRS-5", response.scheduler());
        assertEquals(6.0, response.difficulty());
        assertEquals(18.0, response.stability());
        assertEquals(3, response.reps());
        assertEquals(1, response.lapses());
        assertEquals(3, response.last_rating());
        verify(srsService).reviewPhraseLegacy(USER_ID, ENTRY_ID, true);
        verify(reviewRepository, never()).save(any(FlashcardReview.class));
    }

    @Test
    void rejectsUnsupportedSourceAndMissingNotebook() {
        ResponseStatusException badSource = assertThrows(ResponseStatusException.class,
                () -> service.createEntry(USER_ID,
                        new CreateVocabEntryRequest(NOTEBOOK_ID, "phrase", null, null, "unknown", null)));
        assertEquals(HttpStatus.BAD_REQUEST, badSource.getStatusCode());

        ResponseStatusException missingNotebook = assertThrows(ResponseStatusException.class,
                () -> service.createEntry(USER_ID,
                        new CreateVocabEntryRequest(NOTEBOOK_ID, "phrase", null, null, "manual", null)));
        assertEquals(HttpStatus.NOT_FOUND, missingNotebook.getStatusCode());
    }

    @Test
    void clientSuppliedNotebookIdIsIdempotentForTheSameUser() {
        VocabNotebook existing = new VocabNotebook();
        existing.setId(NOTEBOOK_ID);
        existing.setUserId(USER_ID);
        existing.setName("Existing notebook");
        when(notebookRepository.findById(NOTEBOOK_ID)).thenReturn(Optional.of(existing));

        VocabNotebookResponse response = service.createNotebook(USER_ID,
                new CreateVocabNotebookRequest("Another name", true, NOTEBOOK_ID));

        assertEquals(NOTEBOOK_ID, response.id());
        assertEquals("Existing notebook", response.name());
        verify(notebookRepository, never()).save(any(VocabNotebook.class));
    }

    @Test
    void clientSuppliedEntryIdIsIdempotentForTheSameUser() {
        VocabEntry existing = new VocabEntry();
        existing.setId(ENTRY_ID);
        existing.setUserId(USER_ID);
        existing.setNotebookId(NOTEBOOK_ID);
        existing.setPhrase("existing phrase");
        existing.setSource("manual");
        when(entryRepository.findById(ENTRY_ID)).thenReturn(Optional.of(existing));

        VocabEntryResponse response = service.createEntry(USER_ID,
                new CreateVocabEntryRequest(NOTEBOOK_ID, "another phrase", null, null, "manual", null, ENTRY_ID));

        assertEquals(ENTRY_ID, response.id());
        assertEquals("existing phrase", response.phrase());
        verify(entryRepository, never()).save(any(VocabEntry.class));
    }
}
