package com.ielts.speaking.learner.srs.service;

import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import com.ielts.speaking.learner.events.event.SrsReviewedEvent;
import com.ielts.speaking.learner.srs.dto.ReviewSrsCardRequest;
import com.ielts.speaking.learner.srs.dto.SrsQueueResponse;
import com.ielts.speaking.learner.srs.dto.SrsReviewResponse;
import com.ielts.speaking.learner.srs.entity.MistakeReview;
import com.ielts.speaking.learner.srs.entity.SrsReviewLog;
import com.ielts.speaking.learner.srs.repository.MistakeReviewRepository;
import com.ielts.speaking.learner.srs.repository.SrsReviewLogRepository;
import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import com.ielts.speaking.learner.vocabulary.repository.FlashcardReviewRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabEntryRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SrsServiceTest {

    private static final UUID USER = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID OTHER_USER = UUID.fromString("44444444-4444-4444-4444-444444444444");
    private static final UUID PHRASE_ID = UUID.fromString("10000000-0000-4000-8000-000000000001");
    private static final UUID DUE_PHRASE_ID = UUID.fromString("10000000-0000-4000-8000-000000000002");
    private static final UUID FUTURE_PHRASE_ID = UUID.fromString("10000000-0000-4000-8000-000000000003");

    private MistakeRepository mistakeRepository;
    private MistakeReviewRepository mistakeReviewRepository;
    private VocabEntryRepository entryRepository;
    private FlashcardReviewRepository flashcardReviewRepository;
    private SrsReviewLogRepository logRepository;
    private ApplicationEventPublisher eventPublisher;
    private SrsService service;

    @BeforeEach
    void setUp() {
        mistakeRepository = Mockito.mock(MistakeRepository.class);
        mistakeReviewRepository = Mockito.mock(MistakeReviewRepository.class);
        entryRepository = Mockito.mock(VocabEntryRepository.class);
        flashcardReviewRepository = Mockito.mock(FlashcardReviewRepository.class);
        logRepository = Mockito.mock(SrsReviewLogRepository.class);
        eventPublisher = Mockito.mock(ApplicationEventPublisher.class);
        service = new SrsService(mistakeRepository, mistakeReviewRepository, entryRepository,
                flashcardReviewRepository, logRepository, new FsrsScheduler(), eventPublisher);
        when(mistakeReviewRepository.save(any(MistakeReview.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(flashcardReviewRepository.save(any(FlashcardReview.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(logRepository.save(any(SrsReviewLog.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void queueIncludesOpenMistakesAndSavedPhrasesWithWholeQueueCounts() {
        Instant now = Instant.now();
        Mistake open = mistake(MistakeStatus.OPEN, now);
        Mistake resolved = mistake(MistakeStatus.RESOLVED, now);
        VocabEntry newPhrase = entry(PHRASE_ID, "a golden opportunity", now);
        VocabEntry duePhrase = entry(DUE_PHRASE_ID, "broaden my horizons", now);
        VocabEntry futurePhrase = entry(FUTURE_PHRASE_ID, "from scratch", now);
        FlashcardReview dueReview = phraseReview(duePhrase.getId(), 7, 7, now.minus(2, ChronoUnit.DAYS),
                now.minus(2, ChronoUnit.DAYS), 7);
        FlashcardReview futureReview = phraseReview(futurePhrase.getId(), 15, 6, now.minus(5, ChronoUnit.DAYS),
                now.plus(10, ChronoUnit.DAYS), 15);
        when(mistakeRepository.findByUserIdOrderByLastSeenAtDesc(USER)).thenReturn(List.of(open, resolved));
        when(entryRepository.findByUserIdOrderByCreatedAtAsc(USER)).thenReturn(List.of(newPhrase, duePhrase, futurePhrase));
        when(mistakeReviewRepository.findByUserId(USER)).thenReturn(List.of());
        when(flashcardReviewRepository.findByUserId(USER)).thenReturn(List.of(dueReview, futureReview));

        SrsQueueResponse response = service.queue(USER, "all", "due", 50);

        assertEquals(3, response.items().size());
        assertEquals(4, response.counts().total());
        assertEquals(3, response.counts().due());
        assertEquals(2, response.counts().new_cards());
        assertEquals(1, response.counts().mistakes());
        assertEquals(3, response.counts().phrases());
        assertEquals(1, response.counts().due_mistakes());
        assertEquals(2, response.counts().due_phrases());
        assertEquals("FSRS-5", response.scheduler());
        assertEquals(0.9, response.desired_retention());
        assertEquals(DUE_PHRASE_ID, response.items().get(0).card_id());
        assertFalse(response.items().stream().anyMatch(item -> item.card_id().equals(FUTURE_PHRASE_ID)));
        assertFalse(response.items().stream().anyMatch(item -> item.card_id().equals(resolved.getId())));
        var newCard = response.items().stream().filter(item -> item.card_id().equals(PHRASE_ID)).findFirst().orElseThrow();
        assertTrue(newCard.is_new());
        assertEquals("new", newCard.state());
        assertEquals(1, newCard.next_intervals().again());
        assertEquals(1, newCard.next_intervals().hard());
        assertEquals(3, newCard.next_intervals().good());
        assertEquals(16, newCard.next_intervals().easy());
        assertEquals("a golden opportunity", newCard.title());
        assertEquals("câu trả lời mẫu", newCard.detail());
        assertEquals("manual", newCard.origin());

        SrsQueueResponse mistakesOnly = service.queue(USER, "mistakes", "due", 50);
        assertEquals(1, mistakesOnly.items().size());
        assertEquals(1, mistakesOnly.counts().total());
        SrsQueueResponse phrasesAll = service.queue(USER, "phrases", "all", 50);
        assertEquals(3, phrasesAll.items().size());
        assertEquals(3, phrasesAll.counts().total());
        assertTrue(phrasesAll.items().stream().anyMatch(item -> item.card_id().equals(FUTURE_PHRASE_ID)));
        assertEquals("a golden opportunity", phrasesAll.items().stream()
                .filter(item -> item.card_id().equals(PHRASE_ID)).findFirst().orElseThrow().title());
    }

    @Test
    void rejectsInvalidQueueFiltersAndLimits() {
        ResponseStatusException source = assertThrows(ResponseStatusException.class,
                () -> service.queue(USER, "unknown", "due", 50));
        assertEquals(HttpStatus.BAD_REQUEST, source.getStatusCode());
        ResponseStatusException mode = assertThrows(ResponseStatusException.class,
                () -> service.queue(USER, "all", "today", 50));
        assertEquals(HttpStatus.BAD_REQUEST, mode.getStatusCode());
        ResponseStatusException limit = assertThrows(ResponseStatusException.class,
                () -> service.queue(USER, "all", "due", 0));
        assertEquals(HttpStatus.BAD_REQUEST, limit.getStatusCode());
        ResponseStatusException tooMany = assertThrows(ResponseStatusException.class,
                () -> service.queue(USER, "all", "due", 101));
        assertEquals(HttpStatus.BAD_REQUEST, tooMany.getStatusCode());
    }

    @Test
    void firstMistakeRatingUsesFsrs5AndWritesAnAuditLog() {
        Mistake mistake = mistake(MistakeStatus.OPEN, Instant.now());
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        when(mistakeReviewRepository.findByMistakeIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.empty());

        SrsReviewResponse response = service.review(USER,
                new ReviewSrsCardRequest("mistake", mistake.getId(), 3));

        assertEquals("mistake", response.card_type());
        assertEquals(3, response.rating());
        assertTrue(response.first_review());
        assertNull(response.previous_difficulty());
        assertEquals(5.28243442, response.difficulty());
        assertEquals(3.173, response.stability());
        assertEquals(1, response.reps());
        assertEquals(0, response.lapses());
        assertEquals(3, response.next_interval_days());
        assertEquals(3, ChronoUnit.DAYS.between(response.reviewed_at(), response.due_at()));
        assertEquals("FSRS-5", response.scheduler());
        ArgumentCaptor<SrsReviewLog> log = ArgumentCaptor.forClass(SrsReviewLog.class);
        verify(logRepository).save(log.capture());
        assertEquals("MISTAKE", log.getValue().getCardType());
        assertEquals(mistake.getId(), log.getValue().getCardId());
        assertEquals(3, log.getValue().getRating());
        assertEquals(3, log.getValue().getNextIntervalDays());
        assertNull(log.getValue().getPreviousStability());
        assertEquals(3.173, log.getValue().getStability());
        ArgumentCaptor<SrsReviewedEvent> event = ArgumentCaptor.forClass(SrsReviewedEvent.class);
        verify(eventPublisher).publishEvent(event.capture());
        assertEquals("mistake", event.getValue().cardType());
        assertEquals(mistake.getId(), event.getValue().cardId());
        assertEquals(3, event.getValue().rating());
        assertEquals(3, event.getValue().nextIntervalDays());
    }

    @Test
    void subsequentMistakeRatingsAdvanceTheExistingStateWithoutReplacingTheCard() {
        Instant now = Instant.now();
        Mistake mistake = mistake(MistakeStatus.OPEN, now);
        MistakeReview existing = new MistakeReview();
        existing.setMistakeId(mistake.getId());
        existing.setUserId(USER);
        existing.setDifficulty(5.28243442);
        existing.setStability(3.173);
        existing.setReps(1);
        existing.setLapses(0);
        existing.setLastRating(3);
        existing.setLastReviewedAt(now.minus(3, ChronoUnit.DAYS));
        existing.setDueAt(now);
        existing.setCreatedAt(now.minus(3, ChronoUnit.DAYS));
        existing.setUpdatedAt(now.minus(3, ChronoUnit.DAYS));
        when(mistakeRepository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        when(mistakeReviewRepository.findByMistakeIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(existing));
        FsrsScheduler.MemoryState expected = new FsrsScheduler().nextState(
                new FsrsScheduler.MemoryState(5.28243442, 3.173), 3, 4);

        SrsReviewResponse response = service.review(USER,
                new ReviewSrsCardRequest("mistake", mistake.getId(), 4));

        assertFalse(response.first_review());
        assertEquals(5.28243442, response.previous_difficulty());
        assertEquals(3.173, response.previous_stability());
        assertEquals(expected.difficulty(), response.difficulty());
        assertEquals(expected.stability(), response.stability());
        assertEquals(2, response.reps());
        assertEquals(0, response.lapses());
        assertEquals(new FsrsScheduler().nextIntervalDays(expected), response.next_interval_days());
        verify(mistakeReviewRepository).save(existing);
        ArgumentCaptor<SrsReviewLog> log = ArgumentCaptor.forClass(SrsReviewLog.class);
        verify(logRepository).save(log.capture());
        assertEquals(3, log.getValue().getElapsedDays());
        assertEquals(3.173, log.getValue().getPreviousStability());
    }

    @Test
    void legacyBooleanReviewMapsToAgainAndGoodAndKeepsLegacyCounters() {
        VocabEntry entry = entry(PHRASE_ID, "a golden opportunity", Instant.now());
        when(entryRepository.findByIdAndUserId(PHRASE_ID, USER)).thenReturn(Optional.of(entry));
        when(flashcardReviewRepository.findByEntryIdAndUserId(PHRASE_ID, USER)).thenReturn(Optional.empty());

        FlashcardReview good = service.reviewPhraseLegacy(USER, PHRASE_ID, true);

        assertEquals(1, good.getKnown());
        assertEquals(0, good.getAgain());
        assertEquals(1, good.getStreak());
        assertEquals(1, good.getReps());
        assertEquals(0, good.getLapses());
        assertEquals(3, good.getLastRating());
        assertEquals("FSRS-5", good.getScheduler());
        assertEquals(3.173, good.getStability());
        assertEquals(5.28243442, good.getDifficulty());
        assertEquals(3, ChronoUnit.DAYS.between(good.getLastReviewedAt(), good.getDueAt()));

        FlashcardReview again = service.reviewPhraseLegacy(USER, PHRASE_ID, false);

        assertEquals(0, again.getKnown());
        assertEquals(1, again.getAgain());
        assertEquals(0, again.getStreak());
        assertEquals(1, again.getReps());
        assertEquals(1, again.getLapses());
        assertEquals(1, again.getLastRating());
        assertEquals(0.40255, again.getStability());
        assertEquals(1, ChronoUnit.DAYS.between(again.getLastReviewedAt(), again.getDueAt()));
    }

    @Test
    void migratedSavedPhraseKeepsItsDueDateProgressAndUsesFsrsOnTheNextRating() {
        Instant now = Instant.now();
        VocabEntry entry = entry(PHRASE_ID, "broaden my horizons", now);
        FlashcardReview migrated = phraseReview(PHRASE_ID, 7, 7,
                now.minus(7, ChronoUnit.DAYS), now, 7);
        migrated.setKnown(1);
        migrated.setAgain(1);
        migrated.setStreak(2);
        migrated.setReps(2);
        migrated.setLapses(1);
        migrated.setScheduler("FSRS-5");
        migrated.setLastRating(null);
        when(entryRepository.findByIdAndUserId(PHRASE_ID, USER)).thenReturn(Optional.of(entry));
        when(flashcardReviewRepository.findByEntryIdAndUserId(PHRASE_ID, USER)).thenReturn(Optional.of(migrated));
        FsrsScheduler.MemoryState expected = new FsrsScheduler().nextState(
                new FsrsScheduler.MemoryState(7, 7), 7, 3);
        int expectedInterval = new FsrsScheduler().nextIntervalDays(expected);

        SrsReviewResponse response = service.review(USER, new ReviewSrsCardRequest("phrase", PHRASE_ID, 3));

        assertFalse(response.first_review());
        assertEquals(7.0, response.previous_stability());
        assertEquals(expected.stability(), response.stability());
        assertEquals(expected.difficulty(), response.difficulty());
        assertEquals(expectedInterval, response.next_interval_days());
        assertTrue(response.stability() > 7);
        assertEquals(2, migrated.getKnown());
        assertEquals(1, migrated.getAgain());
        assertEquals(3, migrated.getStreak());
        assertEquals(3, migrated.getReps());
        assertEquals(1, migrated.getLapses());
        assertEquals(3, migrated.getLastRating());
        assertEquals(expectedInterval, ChronoUnit.DAYS.between(migrated.getLastReviewedAt(), migrated.getDueAt()));
        ArgumentCaptor<SrsReviewLog> log = ArgumentCaptor.forClass(SrsReviewLog.class);
        verify(logRepository).save(log.capture());
        assertEquals("PHRASE", log.getValue().getCardType());
        assertEquals(7.0, log.getValue().getPreviousStability());
        assertEquals(7, log.getValue().getElapsedDays());
    }

    @Test
    void reviewRejectsInvalidInputInactiveMistakesAndForeignCards() {
        ResponseStatusException badRating = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest("mistake", UUID.randomUUID(), 0)));
        assertEquals(HttpStatus.BAD_REQUEST, badRating.getStatusCode());
        ResponseStatusException badType = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest("deck", UUID.randomUUID(), 3)));
        assertEquals(HttpStatus.BAD_REQUEST, badType.getStatusCode());
        ResponseStatusException missingType = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest(null, UUID.randomUUID(), 3)));
        assertEquals(HttpStatus.BAD_REQUEST, missingType.getStatusCode());
        ResponseStatusException missingId = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest("phrase", null, 3)));
        assertEquals(HttpStatus.BAD_REQUEST, missingId.getStatusCode());

        UUID missingMistakeId = UUID.randomUUID();
        when(mistakeRepository.findByIdAndUserId(missingMistakeId, USER)).thenReturn(Optional.empty());
        ResponseStatusException missingMistake = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest("mistake", missingMistakeId, 3)));
        assertEquals(HttpStatus.NOT_FOUND, missingMistake.getStatusCode());

        Mistake resolved = mistake(MistakeStatus.RESOLVED, Instant.now());
        when(mistakeRepository.findByIdAndUserId(resolved.getId(), USER)).thenReturn(Optional.of(resolved));
        ResponseStatusException inactive = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest("mistake", resolved.getId(), 3)));
        assertEquals(HttpStatus.CONFLICT, inactive.getStatusCode());
        verify(mistakeReviewRepository, never()).save(any());

        UUID foreignPhraseId = UUID.randomUUID();
        when(entryRepository.findByIdAndUserId(foreignPhraseId, USER)).thenReturn(Optional.empty());
        ResponseStatusException foreignPhrase = assertThrows(ResponseStatusException.class,
                () -> service.review(USER, new ReviewSrsCardRequest("phrase", foreignPhraseId, 3)));
        assertEquals(HttpStatus.NOT_FOUND, foreignPhrase.getStatusCode());
        verify(logRepository, never()).save(any());
    }

    private static Mistake mistake(MistakeStatus status, Instant seen) {
        Mistake mistake = new Mistake();
        mistake.setId(UUID.randomUUID());
        mistake.setUserId(USER);
        mistake.setType(MistakeType.PRONUNCIATION);
        mistake.setNormalizedKey("pronunciation:think:" + mistake.getId());
        mistake.setTitle("Sửa phát âm “think”");
        mistake.setExplanation("Bạn phát âm thành /sɪŋk/.");
        mistake.setSourceSubmissionId(UUID.randomUUID());
        mistake.setSourceQuestion("What do you do in your free time?");
        mistake.setSourcePart("Part 1");
        mistake.setEvidence(new java.util.LinkedHashMap<>(Map.of(
                "word", "think", "ipa", "/θɪŋk/", "score", 42.0)));
        mistake.setOccurrences(1);
        mistake.setStatus(status);
        mistake.setFirstSeenAt(seen);
        mistake.setLastSeenAt(seen);
        mistake.setCreatedAt(seen);
        mistake.setUpdatedAt(seen);
        return mistake;
    }

    private static VocabEntry entry(UUID id, String phrase, Instant now) {
        VocabEntry entry = new VocabEntry();
        entry.setId(id);
        entry.setUserId(USER);
        entry.setNotebookId(UUID.randomUUID());
        entry.setPhrase(phrase);
        entry.setMeaning("câu trả lời mẫu");
        entry.setIpa("/ˈɡəʊldən/");
        entry.setSource("manual");
        entry.setQuestion("What do you do in your free time?");
        entry.setCreatedAt(now);
        entry.setUpdatedAt(now);
        return entry;
    }

    private static FlashcardReview phraseReview(
            UUID entryId,
            double stability,
            double difficulty,
            Instant lastReviewed,
            Instant due,
            int intervalDays
    ) {
        FlashcardReview review = new FlashcardReview();
        review.setEntryId(entryId);
        review.setUserId(USER);
        review.setKnown(1);
        review.setAgain(0);
        review.setStreak(1);
        review.setLastReviewedAt(lastReviewed);
        review.setDueAt(due);
        review.setDifficulty(difficulty);
        review.setStability(stability);
        review.setReps(intervalDays == 7 ? 2 : 1);
        review.setLapses(intervalDays == 7 ? 1 : 0);
        review.setScheduler("FSRS-5");
        review.setLastRating(3);
        review.setUpdatedAt(lastReviewed);
        return review;
    }
}
