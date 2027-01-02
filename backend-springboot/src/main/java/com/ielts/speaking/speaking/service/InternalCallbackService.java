package com.ielts.speaking.speaking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.mistake.service.MistakeIngestionService;
import com.ielts.speaking.quota.entity.QuotaSource;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.entity.SubmissionStatus;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.UUID;

@Service
public class InternalCallbackService {

    private static final Logger log = LoggerFactory.getLogger(InternalCallbackService.class);
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final SpeakingSubmissionRepository submissionRepository;
    private final QuotaRepository quotaRepository;
    private final ObjectMapper objectMapper;
    private final MistakeIngestionService mistakeIngestionService;

    public InternalCallbackService(
            SpeakingSubmissionRepository submissionRepository,
            QuotaRepository quotaRepository,
            ObjectMapper objectMapper,
            MistakeIngestionService mistakeIngestionService
    ) {
        this.submissionRepository = submissionRepository;
        this.quotaRepository = quotaRepository;
        this.objectMapper = objectMapper;
        this.mistakeIngestionService = mistakeIngestionService;
    }

    @Transactional
    public void processCallback(UUID jobId, Map<String, Object> payload) {
        SpeakingSubmission submission = submissionRepository.findById(jobId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Submission not found."));

        SubmissionStatus status = parseStatus(payload.get("status"));
        if (status == SubmissionStatus.COMPLETED) {
            handleCompleted(submission, payload);
        } else if (status == SubmissionStatus.FAILED) {
            handleFailed(submission);
        } else {
            submissionRepository.updateStatus(jobId, status.name());
        }
    }

    private void handleCompleted(SpeakingSubmission submission, Map<String, Object> payload) {
        Object overall = payload.get("overall_band");
        BigDecimal overallBand = overall == null ? null : new BigDecimal(overall.toString());
        if (overallBand == null && payload.get("result") instanceof Map<?, ?> result
                && result.get("grading") instanceof Map<?, ?> grading
                && grading.get("scores") instanceof Map<?, ?> scoreMap
                && scoreMap.get("overall") != null) {
            overallBand = new BigDecimal(scoreMap.get("overall").toString());
        }
        try {
            String resultJson = objectMapper.writeValueAsString(payload.get("result"));
            submissionRepository.markCompleted(submission.getId(), overallBand, resultJson);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to persist grading result.", e);
        }
        if (payload.get("result") instanceof Map<?, ?> result) {
            try {
                mistakeIngestionService.ingestResult(
                        submission.getUserId(),
                        submission.getId(),
                        submission.getIeltsPart(),
                        submission.getQuestionText(),
                        result,
                        submission.getCreatedAt());
            } catch (RuntimeException e) {
                // Mistake normalization must never turn a completed grading result into a failed job.
                log.warn("Could not normalize mistakes for submission {}.", submission.getId(), e);
            }
        }
    }

    private void handleFailed(SpeakingSubmission submission) {
        int locked = submissionRepository.markFailedAndLockRefund(submission.getId());
        if (locked > 0) {
            refundQuota(submission);
        }
    }

    private void refundQuota(SpeakingSubmission submission) {
        QuotaSource source = submission.getQuotaSource();
        if (source == QuotaSource.FREE_DAILY) {
            LocalDate usageDate = submission.getCreatedAt() == null
                    ? LocalDate.now(VIETNAM_ZONE)
                    : submission.getCreatedAt().atZone(VIETNAM_ZONE).toLocalDate();
            quotaRepository.refundDailyFreeQuota(
                    submission.getUserId(),
                    usageDate,
                    submission.getDurationSeconds() != null ? submission.getDurationSeconds() : 0
            );
        } else if (source == QuotaSource.PAID_CREDIT) {
            quotaRepository.refundPaidCredit(submission.getUserId());
        }
    }

    private static SubmissionStatus parseStatus(Object rawStatus) {
        if (rawStatus == null) {
            return SubmissionStatus.PENDING;
        }
        try {
            return SubmissionStatus.valueOf(rawStatus.toString().toUpperCase());
        } catch (IllegalArgumentException e) {
            return SubmissionStatus.PENDING;
        }
    }
}
