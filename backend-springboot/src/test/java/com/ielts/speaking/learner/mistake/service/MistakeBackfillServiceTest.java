package com.ielts.speaking.learner.mistake.service;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MistakeBackfillServiceTest {

    private static final UUID USER = UUID.fromString("33333333-3333-3333-3333-333333333333");

    private HistoricalResultSource source;
    private MistakeIngestionService ingestionService;
    private MistakeBackfillService service;

    @BeforeEach
    void setUp() {
        source = Mockito.mock(HistoricalResultSource.class);
        ingestionService = Mockito.mock(MistakeIngestionService.class);
        service = new MistakeBackfillService(source, ingestionService);
    }

    @Test
    void backfillsOneOwnedCompletedResultThroughTheIngestionService() {
        HistoricalResultSource.HistoricalResult result = result(UUID.randomUUID());
        when(source.findCompletedResult(USER, result.submissionId())).thenReturn(Optional.of(result));

        assertTrue(service.backfillSource(USER, result.submissionId()));

        verify(ingestionService).ingestResult(
                USER, result.submissionId(), result.sourcePart(), result.sourceQuestion(),
                result.result(), result.attemptAt());
    }

    @Test
    void missingOrForeignSourceIsANoOp() {
        UUID missing = UUID.randomUUID();
        when(source.findCompletedResult(USER, missing)).thenReturn(Optional.empty());

        assertFalse(service.backfillSource(USER, missing));
        verify(ingestionService, never()).ingestResult(any(), any(), any(), any(), any(), any());
    }

    @Test
    void backfillsABoundedBatchAndContinuesAfterOneFailure() {
        HistoricalResultSource.HistoricalResult failing = result(UUID.randomUUID());
        HistoricalResultSource.HistoricalResult working = result(UUID.randomUUID());
        when(source.findCompletedUnprocessed(USER, 20)).thenReturn(List.of(failing, working));
        doThrow(new IllegalStateException("normalization failed")).when(ingestionService)
                .ingestResult(USER, failing.submissionId(), failing.sourcePart(), failing.sourceQuestion(),
                        failing.result(), failing.attemptAt());

        assertEquals(1, service.backfillUser(USER, 20));

        verify(ingestionService).ingestResult(USER, working.submissionId(), working.sourcePart(),
                working.sourceQuestion(), working.result(), working.attemptAt());
        verify(source).findCompletedUnprocessed(USER, 20);
    }

    @Test
    void ignoresInvalidBatchInputs() {
        assertEquals(0, service.backfillUser(null, 20));
        assertEquals(0, service.backfillUser(USER, 0));
        verify(source, never()).findCompletedUnprocessed(any(), any(Integer.class));
    }

    private static HistoricalResultSource.HistoricalResult result(UUID submissionId) {
        return new HistoricalResultSource.HistoricalResult(
                submissionId,
                USER,
                "Part 1",
                "What do you do in your free time?",
                Map.of("grading", Map.of("detailed_feedback", Map.of())),
                Instant.parse("2026-12-31T10:00:00Z"));
    }
}
