package com.ielts.speaking.learner.srs.service;

import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import com.ielts.speaking.learner.events.event.SrsReviewedEvent;
import com.ielts.speaking.learner.srs.dto.ReviewSrsCardRequest;
import com.ielts.speaking.learner.srs.dto.SrsCardResponse;
import com.ielts.speaking.learner.srs.dto.SrsNextIntervals;
import com.ielts.speaking.learner.srs.dto.SrsQueueCounts;
import com.ielts.speaking.learner.srs.dto.SrsQueueResponse;
import com.ielts.speaking.learner.srs.dto.SrsReviewResponse;
import com.ielts.speaking.learner.srs.entity.MistakeReview;
import com.ielts.speaking.learner.srs.entity.SrsCardType;
import com.ielts.speaking.learner.srs.entity.SrsReviewLog;
import com.ielts.speaking.learner.srs.repository.MistakeReviewRepository;
import com.ielts.speaking.learner.srs.repository.SrsReviewLogRepository;
import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import com.ielts.speaking.learner.vocabulary.repository.FlashcardReviewRepository;
import com.ielts.speaking.learner.vocabulary.repository.VocabEntryRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * Shared FSRS review queue for open normalized mistakes and saved vocabulary phrases.
 *
 * <p>The queue is read from durable owner-scoped rows and is ordered by due time. New cards are
 * due immediately. Resolved/ignored mistakes never appear; reopening one makes it visible again.</p>
 */
@Service
public class SrsService {

    private static final Logger log = LoggerFactory.getLogger(SrsService.class);
    private static final int DEFAULT_LIMIT = 50;
    private static final int MAX_LIMIT = 100;

    private final MistakeRepository mistakeRepository;
    private final MistakeReviewRepository mistakeReviewRepository;
    private final VocabEntryRepository entryRepository;
    private final FlashcardReviewRepository flashcardReviewRepository;
    private final SrsReviewLogRepository logRepository;
    private final FsrsScheduler scheduler;
    private final ApplicationEventPublisher eventPublisher;

    public SrsService(
            MistakeRepository mistakeRepository,
            MistakeReviewRepository mistakeReviewRepository,
            VocabEntryRepository entryRepository,
            FlashcardReviewRepository flashcardReviewRepository,
            SrsReviewLogRepository logRepository,
            FsrsScheduler scheduler,
            ApplicationEventPublisher eventPublisher
    ) {
        this.mistakeRepository = mistakeRepository;
        this.mistakeReviewRepository = mistakeReviewRepository;
        this.entryRepository = entryRepository;
        this.flashcardReviewRepository = flashcardReviewRepository;
        this.logRepository = logRepository;
        this.scheduler = scheduler;
        this.eventPublisher = eventPublisher;
    }

    @Transactional(readOnly = true)
    public SrsQueueResponse queue(UUID userId, String sourceFilter, String modeFilter, Integer limit) {
        SrsCardType source = parseSource(sourceFilter);
        String mode = parseMode(modeFilter);
        int effectiveLimit = limit == null ? DEFAULT_LIMIT : limit;
        if (effectiveLimit < 1 || effectiveLimit > MAX_LIMIT) {
            throw badRequest("limit must be between 1 and " + MAX_LIMIT + ".");
        }
        Instant now = Instant.now();

        List<Mistake> mistakes = source == SrsCardType.PHRASE
                ? List.of()
                : mistakeRepository.findByUserIdOrderByLastSeenAtDesc(userId).stream()
                        .filter(mistake -> mistake.getStatus() == MistakeStatus.OPEN)
                        .toList();
        List<VocabEntry> entries = source == SrsCardType.MISTAKE
                ? List.of()
                : entryRepository.findByUserIdOrderByCreatedAtAsc(userId);
        Map<UUID, MistakeReview> mistakeReviews = mistakeReviewRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(MistakeReview::getMistakeId, Function.identity()));
        Map<UUID, FlashcardReview> phraseReviews = flashcardReviewRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(FlashcardReview::getEntryId, Function.identity()));

        List<QueueCard> all = new ArrayList<>();
        for (Mistake mistake : mistakes) {
            MistakeReview review = mistakeReviews.get(mistake.getId());
            QueueCard card = mistakeCard(mistake, review, now);
            all.add(card);
        }
        for (VocabEntry entry : entries) {
            FlashcardReview review = phraseReviews.get(entry.getId());
            QueueCard card = phraseCard(entry, review, now);
            all.add(card);
        }

        long due = all.stream().filter(QueueCard::due).count();
        long newCards = all.stream().filter(QueueCard::isNew).count();
        long mistakeCount = all.stream().filter(card -> card.type == SrsCardType.MISTAKE).count();
        long phraseCount = all.stream().filter(card -> card.type == SrsCardType.PHRASE).count();
        long dueMistakes = all.stream().filter(card -> card.type == SrsCardType.MISTAKE && card.due).count();
        long duePhrases = all.stream().filter(card -> card.type == SrsCardType.PHRASE && card.due).count();
        SrsQueueCounts counts = new SrsQueueCounts(
                due, all.size(), newCards, mistakeCount, phraseCount, dueMistakes, duePhrases);

        List<SrsCardResponse> items = all.stream()
                .filter(card -> "all".equals(mode) || card.due)
                .sorted(Comparator.comparing((QueueCard card) -> card.sortDue)
                        .thenComparing(card -> card.type.ordinal())
                        .thenComparing(card -> card.response.card_id()))
                .limit(effectiveLimit)
                .map(card -> card.response)
                .toList();
        return new SrsQueueResponse(
                items, counts, now, FsrsScheduler.VERSION, FsrsScheduler.DESIRED_RETENTION);
    }

    @Transactional
    public SrsReviewResponse review(UUID userId, ReviewSrsCardRequest request) {
        if (request == null) throw badRequest("Request body is required.");
        SrsCardType type = parseRequiredType(request.card_type());
        if (request.card_id() == null) throw badRequest("card_id is required.");
        if (request.rating() == null || request.rating() < 1 || request.rating() > 4) {
            throw badRequest("rating must be 1 (Again), 2 (Hard), 3 (Good) or 4 (Easy).");
        }
        Instant now = Instant.now();
        if (type == SrsCardType.MISTAKE) {
            Mistake mistake = mistakeRepository.findByIdAndUserId(request.card_id(), userId)
                    .orElseThrow(() -> notFound("Mistake not found."));
            if (mistake.getStatus() != MistakeStatus.OPEN) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Mistake is not active.");
            }
            MistakeReview existing = mistakeReviewRepository
                    .findByMistakeIdAndUserId(request.card_id(), userId)
                    .orElse(null);
            return applyMistakeReview(userId, mistake, existing, request.rating(), now);
        }
        VocabEntry entry = entryRepository.findByIdAndUserId(request.card_id(), userId)
                .orElseThrow(() -> notFound("Vocabulary entry not found."));
        FlashcardReview existing = flashcardReviewRepository
                .findByEntryIdAndUserId(request.card_id(), userId)
                .orElse(null);
        return applyPhraseReview(userId, entry, existing, request.rating(), now);
    }

    /**
     * Backwards-compatible boolean review for the existing vocabulary endpoint. "Known" maps to
     * Good (3) and "not known" maps to Again (1); the response still exposes the legacy counters.
     */
    @Transactional
    public FlashcardReview reviewPhraseLegacy(UUID userId, UUID entryId, boolean known) {
        VocabEntry entry = entryRepository.findByIdAndUserId(entryId, userId)
                .orElseThrow(() -> notFound("Vocabulary entry not found."));
        FlashcardReview existing = flashcardReviewRepository
                .findByEntryIdAndUserId(entryId, userId)
                .orElse(null);
        return applyPhraseReviewEntity(userId, entry, existing, known ? 3 : 1, Instant.now())
                .review;
    }

    private QueueCard mistakeCard(Mistake mistake, MistakeReview review, Instant now) {
        FsrsScheduler.MemoryState state = review == null
                ? null
                : new FsrsScheduler.MemoryState(review.getDifficulty(), review.getStability());
        long elapsed = review == null ? 0 : elapsedDays(review.getLastReviewedAt(), now);
        SrsNextIntervals preview = preview(state, elapsed);
        Map<String, Object> evidence = mistake.getEvidence() == null
                ? Map.of()
                : new LinkedHashMap<>(mistake.getEvidence());
        Object ipa = evidence.get("ipa");
        SrsCardResponse response = new SrsCardResponse(
                SrsCardType.MISTAKE.wireName(),
                mistake.getId(),
                mistake.getTitle(),
                mistake.getExplanation(),
                ipa instanceof String text ? text : null,
                null,
                mistake.getSourceSubmissionId(),
                mistake.getSourceQuestion(),
                mistake.getSourcePart(),
                evidence,
                mistake.getOccurrences() == null ? 1 : mistake.getOccurrences(),
                review == null,
                review == null ? "new" : "review",
                review == null ? null : review.getDueAt(),
                review == null ? null : review.getLastReviewedAt(),
                review == null ? null : review.getDifficulty(),
                review == null ? null : review.getStability(),
                review == null ? 0 : value(review.getReps()),
                review == null ? 0 : value(review.getLapses()),
                preview);
        Instant sortDue = review == null ? now : review.getDueAt();
        boolean due = review == null || !review.getDueAt().isAfter(now);
        return new QueueCard(SrsCardType.MISTAKE, response, review == null, due, sortDue);
    }

    private QueueCard phraseCard(VocabEntry entry, FlashcardReview review, Instant now) {
        FsrsScheduler.MemoryState state = review == null || review.getStability() == null
                ? null
                : new FsrsScheduler.MemoryState(review.getDifficulty(), review.getStability());
        long elapsed = review == null || review.getLastReviewedAt() == null
                ? 0
                : elapsedDays(review.getLastReviewedAt(), now);
        SrsNextIntervals preview = preview(state, elapsed);
        Map<String, Object> evidence = new LinkedHashMap<>();
        evidence.put("phrase", entry.getPhrase());
        if (entry.getMeaning() != null) evidence.put("meaning", entry.getMeaning());
        if (entry.getIpa() != null) evidence.put("ipa", entry.getIpa());
        if (entry.getSource() != null) evidence.put("source", entry.getSource());
        if (entry.getQuestion() != null) evidence.put("question", entry.getQuestion());
        boolean isNew = state == null;
        SrsCardResponse response = new SrsCardResponse(
                SrsCardType.PHRASE.wireName(),
                entry.getId(),
                entry.getPhrase(),
                entry.getMeaning(),
                entry.getIpa(),
                entry.getSource(),
                null,
                entry.getQuestion(),
                null,
                evidence,
                0,
                isNew,
                isNew ? "new" : "review",
                review == null || isNew ? null : review.getDueAt(),
                review == null || isNew ? null : review.getLastReviewedAt(),
                isNew ? null : review.getDifficulty(),
                isNew ? null : review.getStability(),
                isNew ? 0 : value(review.getReps()),
                isNew ? 0 : value(review.getLapses()),
                preview);
        Instant sortDue = review == null || isNew ? now : review.getDueAt();
        boolean due = review == null || isNew || !review.getDueAt().isAfter(now);
        return new QueueCard(SrsCardType.PHRASE, response, isNew, due, sortDue);
    }

    private SrsNextIntervals preview(FsrsScheduler.MemoryState state, long elapsedDays) {
        Map<Integer, Integer> intervals = scheduler.previewIntervals(state, elapsedDays);
        return new SrsNextIntervals(
                intervals.get(1), intervals.get(2), intervals.get(3), intervals.get(4));
    }

    private SrsReviewResponse applyMistakeReview(
            UUID userId,
            Mistake mistake,
            MistakeReview existing,
            int rating,
            Instant now
    ) {
        boolean first = existing == null;
        MistakeReview review = first ? new MistakeReview() : existing;
        if (first) {
            review.setMistakeId(mistake.getId());
            review.setUserId(userId);
            review.setReps(0);
            review.setLapses(0);
            review.setCreatedAt(now);
        }
        FsrsScheduler.MemoryState previous = first
                ? null
                : new FsrsScheduler.MemoryState(review.getDifficulty(), review.getStability());
        long elapsed = first ? 0 : elapsedDays(review.getLastReviewedAt(), now);
        FsrsScheduler.MemoryState next = scheduler.nextState(previous, elapsed, rating);
        int intervalDays = scheduler.nextIntervalDays(next);
        review.setScheduler(FsrsScheduler.VERSION);
        review.setDifficulty(next.difficulty());
        review.setStability(next.stability());
        review.setReps(value(review.getReps()) + 1);
        review.setLapses(value(review.getLapses()) + (rating == 1 ? 1 : 0));
        review.setLastRating(rating);
        review.setLastReviewedAt(now);
        review.setDueAt(now.plus(intervalDays, ChronoUnit.DAYS));
        review.setElapsedDays(Math.toIntExact(Math.min(elapsed, Integer.MAX_VALUE)));
        review.setUpdatedAt(now);
        MistakeReview saved = mistakeReviewRepository.save(review);
        writeLog(userId, SrsCardType.MISTAKE, mistake.getId(), rating, elapsed, previous, next, intervalDays, now);
        log.debug("Publishing srs_reviewed for mistake card {} rating {}.", mistake.getId(), rating);
        eventPublisher.publishEvent(new SrsReviewedEvent(
                userId, SrsCardType.MISTAKE.wireName(), mistake.getId(), rating, intervalDays, now));
        return reviewResponse(SrsCardType.MISTAKE, mistake.getId(), rating, previous, saved, first);
    }

    private SrsReviewResponse applyPhraseReview(
            UUID userId,
            VocabEntry entry,
            FlashcardReview existing,
            int rating,
            Instant now
    ) {
        PhraseOutcome outcome = applyPhraseReviewEntity(userId, entry, existing, rating, now);
        return reviewResponse(SrsCardType.PHRASE, entry.getId(), rating,
                outcome.previous, outcome.review, outcome.first);
    }

    private PhraseOutcome applyPhraseReviewEntity(
            UUID userId,
            VocabEntry entry,
            FlashcardReview existing,
            int rating,
            Instant now
    ) {
        boolean first = existing == null || existing.getStability() == null;
        FlashcardReview review = existing == null ? new FlashcardReview() : existing;
        if (existing == null) {
            review.setEntryId(entry.getId());
            review.setUserId(userId);
            review.setKnown(0);
            review.setAgain(0);
            review.setStreak(0);
            review.setReps(0);
            review.setLapses(0);
        }
        FsrsScheduler.MemoryState previous = first
                ? null
                : new FsrsScheduler.MemoryState(review.getDifficulty(), review.getStability());
        long elapsed = first || review.getLastReviewedAt() == null
                ? 0
                : elapsedDays(review.getLastReviewedAt(), now);
        FsrsScheduler.MemoryState next = scheduler.nextState(previous, elapsed, rating);
        int intervalDays = scheduler.nextIntervalDays(next);
        review.setScheduler(FsrsScheduler.VERSION);
        review.setDifficulty(next.difficulty());
        review.setStability(next.stability());
        review.setReps(value(review.getReps()) + 1);
        review.setLapses(value(review.getLapses()) + (rating == 1 ? 1 : 0));
        review.setLastRating(rating);
        review.setLastReviewedAt(now);
        review.setDueAt(now.plus(intervalDays, ChronoUnit.DAYS));
        review.setElapsedDays(Math.toIntExact(Math.min(elapsed, Integer.MAX_VALUE)));
        review.setUpdatedAt(now);
        boolean known = rating >= 2;
        review.setKnown(value(review.getKnown()) + (known ? 1 : 0));
        review.setAgain(value(review.getAgain()) + (known ? 0 : 1));
        review.setStreak(known ? value(review.getStreak()) + 1 : 0);
        FlashcardReview saved = flashcardReviewRepository.save(review);
        writeLog(userId, SrsCardType.PHRASE, entry.getId(), rating, elapsed, previous, next, intervalDays, now);
        log.debug("Publishing srs_reviewed for phrase card {} rating {}.", entry.getId(), rating);
        eventPublisher.publishEvent(new SrsReviewedEvent(
                userId, SrsCardType.PHRASE.wireName(), entry.getId(), rating, intervalDays, now));
        return new PhraseOutcome(saved, previous, first);
    }

    private void writeLog(
            UUID userId,
            SrsCardType type,
            UUID cardId,
            int rating,
            long elapsed,
            FsrsScheduler.MemoryState previous,
            FsrsScheduler.MemoryState next,
            int intervalDays,
            Instant now
    ) {
        SrsReviewLog log = new SrsReviewLog();
        log.setUserId(userId);
        log.setCardType(type.name());
        log.setCardId(cardId);
        log.setScheduler(FsrsScheduler.VERSION);
        log.setRating(rating);
        log.setElapsedDays(Math.toIntExact(Math.min(elapsed, Integer.MAX_VALUE)));
        log.setPreviousDifficulty(previous == null ? null : previous.difficulty());
        log.setPreviousStability(previous == null ? null : previous.stability());
        log.setDifficulty(next.difficulty());
        log.setStability(next.stability());
        log.setNextIntervalDays(intervalDays);
        log.setReviewedAt(now);
        log.setCreatedAt(now);
        logRepository.save(log);
    }

    private SrsReviewResponse reviewResponse(
            SrsCardType type,
            UUID cardId,
            int rating,
            FsrsScheduler.MemoryState previous,
            FlashcardReview review,
            boolean first
    ) {
        return new SrsReviewResponse(
                type.wireName(),
                cardId,
                rating,
                previous == null ? null : previous.difficulty(),
                previous == null ? null : previous.stability(),
                review.getDifficulty(),
                review.getStability(),
                value(review.getReps()),
                value(review.getLapses()),
                (int) Math.max(1, ChronoUnit.DAYS.between(review.getLastReviewedAt(), review.getDueAt())),
                review.getDueAt(),
                review.getLastReviewedAt(),
                FsrsScheduler.VERSION,
                first);
    }

    private SrsReviewResponse reviewResponse(
            SrsCardType type,
            UUID cardId,
            int rating,
            FsrsScheduler.MemoryState previous,
            MistakeReview review,
            boolean first
    ) {
        return new SrsReviewResponse(
                type.wireName(),
                cardId,
                rating,
                previous == null ? null : previous.difficulty(),
                previous == null ? null : previous.stability(),
                review.getDifficulty(),
                review.getStability(),
                value(review.getReps()),
                value(review.getLapses()),
                (int) Math.max(1, ChronoUnit.DAYS.between(review.getLastReviewedAt(), review.getDueAt())),
                review.getDueAt(),
                review.getLastReviewedAt(),
                FsrsScheduler.VERSION,
                first);
    }

    private static long elapsedDays(Instant lastReviewedAt, Instant now) {
        if (lastReviewedAt == null) return 0;
        return Math.max(0, ChronoUnit.DAYS.between(lastReviewedAt, now));
    }

    private static int value(Integer value) {
        return value == null ? 0 : value;
    }

    private static SrsCardType parseSource(String raw) {
        if (raw == null || raw.isBlank() || "all".equalsIgnoreCase(raw.trim())) return null;
        try {
            return SrsCardType.fromWire(raw);
        } catch (IllegalArgumentException exception) {
            throw badRequest("source must be all, mistakes or phrases.");
        }
    }

    private static SrsCardType parseRequiredType(String raw) {
        if (raw == null || raw.isBlank()) throw badRequest("card_type is required.");
        try {
            SrsCardType type = SrsCardType.fromWire(raw);
            if (type == null) throw new IllegalArgumentException();
            return type;
        } catch (IllegalArgumentException exception) {
            throw badRequest("card_type must be mistake or phrase.");
        }
    }

    private static String parseMode(String raw) {
        if (raw == null || raw.isBlank()) return "due";
        String mode = raw.trim().toLowerCase(Locale.ROOT);
        if (!"due".equals(mode) && !"all".equals(mode)) {
            throw badRequest("mode must be due or all.");
        }
        return mode;
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException notFound(String message) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, message);
    }

    private record QueueCard(
            SrsCardType type,
            SrsCardResponse response,
            boolean isNew,
            boolean due,
            Instant sortDue
    ) {
    }

    private record PhraseOutcome(
            FlashcardReview review,
            FsrsScheduler.MemoryState previous,
            boolean first
    ) {
    }
}
