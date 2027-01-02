package com.ielts.speaking.learner.mistake.service;

import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Owner-scoped, idempotent lazy backfill for completed results that predate H2. No global scan is
 * performed: work only happens for the user whose result, mistake bank or SRS queue is requested.
 */
@Service
public class MistakeBackfillService {

    private static final Logger log = LoggerFactory.getLogger(MistakeBackfillService.class);

    private final HistoricalResultSource resultSource;
    private final MistakeIngestionService ingestionService;

    public MistakeBackfillService(
            HistoricalResultSource resultSource,
            MistakeIngestionService ingestionService
    ) {
        this.resultSource = resultSource;
        this.ingestionService = ingestionService;
    }

    /** Backfills one requested source result; returns true when a result was found and processed. */
    public boolean backfillSource(UUID userId, UUID submissionId) {
        var result = resultSource.findCompletedResult(userId, submissionId);
        if (result.isEmpty()) return false;
        return ingest(result.get());
    }

    /** Backfills a bounded batch of the user's most recent unprocessed completed results. */
    public int backfillUser(UUID userId, int limit) {
        if (userId == null || limit < 1) return 0;
        List<HistoricalResultSource.HistoricalResult> results =
                resultSource.findCompletedUnprocessed(userId, limit);
        int processed = 0;
        for (HistoricalResultSource.HistoricalResult result : results) {
            if (ingest(result)) processed++;
        }
        return processed;
    }

    private boolean ingest(HistoricalResultSource.HistoricalResult result) {
        try {
            ingestionService.ingestResult(
                    result.userId(),
                    result.submissionId(),
                    result.sourcePart(),
                    result.sourceQuestion(),
                    result.result(),
                    result.attemptAt());
            return true;
        } catch (RuntimeException exception) {
            log.warn("Could not backfill mistakes for completed submission {}.",
                    result.submissionId(), exception);
            return false;
        }
    }
}
