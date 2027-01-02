package com.ielts.speaking.speaking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.core.type.TypeReference;
import com.ielts.speaking.learner.events.event.RetryCompletedEvent;
import com.ielts.speaking.learner.events.repository.LearningEventRepository;
import com.ielts.speaking.learner.mistake.service.MistakeIngestionService;
import com.ielts.speaking.quota.entity.QuotaSource;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.entity.SubmissionStatus;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class InternalCallbackService {

    private static final Logger log = LoggerFactory.getLogger(InternalCallbackService.class);
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final List<String> CRITERIA = List.of(
            "fluency_coherence", "lexical_resource", "grammatical_range_accuracy", "pronunciation");

    private final SpeakingSubmissionRepository submissionRepository;
    private final QuotaRepository quotaRepository;
    private final ObjectMapper objectMapper;
    private final MistakeIngestionService mistakeIngestionService;
    private final LearningEventRepository learningEventRepository;
    private final ApplicationEventPublisher eventPublisher;

    public InternalCallbackService(
            SpeakingSubmissionRepository submissionRepository,
            QuotaRepository quotaRepository,
            ObjectMapper objectMapper,
            MistakeIngestionService mistakeIngestionService,
            LearningEventRepository learningEventRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.submissionRepository = submissionRepository;
        this.quotaRepository = quotaRepository;
        this.objectMapper = objectMapper;
        this.mistakeIngestionService = mistakeIngestionService;
        this.learningEventRepository = learningEventRepository;
        this.eventPublisher = eventPublisher;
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
            publishRetryCompleted(submission, overallBand, result);
        }
    }

    private void publishRetryCompleted(
            SpeakingSubmission retry,
            BigDecimal currentOverallBand,
            Map<?, ?> currentResult
    ) {
        try {
            String attemptId = retry.getId().toString();
            String rawProperties = learningEventRepository.findRetryStartedProperties(attemptId);
            if (rawProperties == null || rawProperties.isBlank()) return;
            if (learningEventRepository.existsRetryCompleted(attemptId)) return;
            Map<String, Object> properties = objectMapper.readValue(
                    rawProperties, new TypeReference<Map<String, Object>>() { });
            UUID sourceId = uuid(properties.get("source_attempt_id"));
            UUID fixId = uuid(properties.get("fix_id"));
            if (sourceId == null || fixId == null) return;
            SpeakingSubmission source = submissionRepository
                    .findByIdAndUserId(sourceId, retry.getUserId())
                    .orElse(null);
            if (source == null) return;

            Double sourceOverall = overallScore(source.getResultJson(), source.getOverallBand());
            Double currentOverall = overallScore(currentResult, currentOverallBand);
            Double overallDelta = delta(currentOverall, sourceOverall);
            Map<String, Double> criterionDeltas = new LinkedHashMap<>();
            for (String criterion : CRITERIA) {
                Double value = delta(score(currentResult, criterion), score(source.getResultJson(), criterion));
                if (value != null) criterionDeltas.put(criterion, value);
            }
            String criterionKey = properties.get("criterion_key") instanceof String text ? text : null;
            Double criterionDelta = criterionKey == null ? null : criterionDeltas.get(criterionKey);
            boolean improved = criterionDelta != null && criterionDelta > 0;
            eventPublisher.publishEvent(new RetryCompletedEvent(
                    retry.getUserId(),
                    sourceId,
                    retry.getId(),
                    fixId,
                    properties.get("fix_type") instanceof String text ? text : null,
                    criterionKey,
                    overallDelta,
                    criterionDelta,
                    criterionDeltas,
                    improved,
                    Instant.now()));
        } catch (Exception exception) {
            // Retry analytics must never affect the completed grade.
            log.warn("Could not emit retry_completed for submission {}.", retry.getId(), exception);
        }
    }

    private static UUID uuid(Object value) {
        if (!(value instanceof String text)) return null;
        try {
            return UUID.fromString(text);
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private static Double overallScore(Map<?, ?> result, BigDecimal fallback) {
        Double score = score(result, "overall");
        return score != null ? score : fallback == null ? null : fallback.doubleValue();
    }

    private static Double score(Map<?, ?> result, String key) {
        if (result == null) return null;
        if (!(result.get("grading") instanceof Map<?, ?> grading)) return null;
        if (!(grading.get("scores") instanceof Map<?, ?> scores)) return null;
        Object value = scores.get(key);
        if (value instanceof Number number) return number.doubleValue();
        if (value instanceof String text) {
            try {
                return Double.parseDouble(text);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static Double delta(Double current, Double previous) {
        if (current == null || previous == null) return null;
        return Math.round((current - previous) * 10d) / 10d;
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
