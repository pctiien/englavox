package com.ielts.speaking.speaking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.mistake.service.MistakeIngestionService;
import com.ielts.speaking.quota.entity.QuotaSource;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.entity.SubmissionStatus;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class InternalCallbackServiceTest {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private SpeakingSubmissionRepository submissionRepository;
    private QuotaRepository quotaRepository;
    private MistakeIngestionService mistakeIngestionService;
    private InternalCallbackService service;

    @BeforeEach
    void setUp() {
        submissionRepository = Mockito.mock(SpeakingSubmissionRepository.class);
        quotaRepository = Mockito.mock(QuotaRepository.class);
        mistakeIngestionService = Mockito.mock(MistakeIngestionService.class);
        service = new InternalCallbackService(
                submissionRepository, quotaRepository, new ObjectMapper(), mistakeIngestionService);
    }

    @Test
    void completedCallbackPersistsResultAndOverallBand() {
        UUID jobId = UUID.randomUUID();
        SpeakingSubmission submission = submission(jobId, "FREE_DAILY", 30);
        when(submissionRepository.findById(jobId)).thenReturn(Optional.of(submission));

        Map<String, Object> result = Map.of(
                "grading", Map.of("scores", Map.of("overall", 6.5))
        );
        service.processCallback(jobId, Map.of("status", "COMPLETED", "overall_band", 6.5, "result", result));

        verify(submissionRepository).markCompleted(eq(jobId), any(), anyString());
        verify(mistakeIngestionService).ingestResult(
                eq(submission.getUserId()), eq(jobId), eq("Part 1"), eq("What do you do in your free time?"),
                eq(result), eq(submission.getCreatedAt()));
        verify(quotaRepository, never()).refundDailyFreeQuota(any(), any(), anyInt());
    }

    @Test
    void completedCallbackStillSucceedsWhenMistakeNormalizationFails() {
        UUID jobId = UUID.randomUUID();
        SpeakingSubmission submission = submission(jobId, "FREE_DAILY", 30);
        when(submissionRepository.findById(jobId)).thenReturn(Optional.of(submission));
        doThrow(new RuntimeException("normalization failed"))
                .when(mistakeIngestionService)
                .ingestResult(any(), any(), any(), any(), any(), any());

        service.processCallback(jobId, Map.of(
                "status", "COMPLETED", "overall_band", 6.5,
                "result", Map.of("grading", Map.of("scores", Map.of("overall", 6.5)))));

        verify(submissionRepository).markCompleted(eq(jobId), any(), anyString());
    }

    @Test
    void failedCallbackLocksRefundAndRefundsFreeQuotaOnce() {
        UUID jobId = UUID.randomUUID();
        SpeakingSubmission submission = submission(jobId, "FREE_DAILY", 42);
        when(submissionRepository.findById(jobId)).thenReturn(Optional.of(submission));
        when(submissionRepository.markFailedAndLockRefund(jobId)).thenReturn(1);

        service.processCallback(jobId, Map.of("status", "FAILED", "error", "boom"));

        LocalDate expectedDate = submission.getCreatedAt().atZone(VIETNAM_ZONE).toLocalDate();
        verify(quotaRepository).refundDailyFreeQuota(submission.getUserId(), expectedDate, 42);
        verify(mistakeIngestionService, never()).ingestResult(any(), any(), any(), any(), any(), any());
    }

    @Test
    void failedCallbackDoesNotRefundWhenAtomicLockFails() {
        UUID jobId = UUID.randomUUID();
        SpeakingSubmission submission = submission(jobId, "PAID_CREDIT", 42);
        when(submissionRepository.findById(jobId)).thenReturn(Optional.of(submission));
        when(submissionRepository.markFailedAndLockRefund(jobId)).thenReturn(0);

        service.processCallback(jobId, Map.of("status", "FAILED"));

        verify(quotaRepository, never()).refundPaidCredit(any());
    }

    @Test
    void failedPaidCreditCallbackRefundsCredit() {
        UUID jobId = UUID.randomUUID();
        SpeakingSubmission submission = submission(jobId, "PAID_CREDIT", 42);
        when(submissionRepository.findById(jobId)).thenReturn(Optional.of(submission));
        when(submissionRepository.markFailedAndLockRefund(jobId)).thenReturn(1);

        service.processCallback(jobId, Map.of("status", "FAILED"));

        verify(quotaRepository).refundPaidCredit(submission.getUserId());
    }

    private static SpeakingSubmission submission(UUID id, String quotaSource, int duration) {
        SpeakingSubmission s = new SpeakingSubmission();
        s.setId(id);
        s.setUserId(UUID.randomUUID());
        s.setQuotaSource(QuotaSource.valueOf(quotaSource));
        s.setDurationSeconds(duration);
        s.setStatus(SubmissionStatus.PENDING);
        s.setCreatedAt(Instant.now());
        s.setIeltsPart("Part 1");
        s.setQuestionText("What do you do in your free time?");
        return s;
    }
}
