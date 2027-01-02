package com.ielts.speaking.speaking.service;

import com.ielts.speaking.learner.mistake.service.HistoricalResultSource;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.entity.SubmissionStatus;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SpeakingHistoricalResultSource implements HistoricalResultSource {

    private final SpeakingSubmissionRepository submissionRepository;

    public SpeakingHistoricalResultSource(SpeakingSubmissionRepository submissionRepository) {
        this.submissionRepository = submissionRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<HistoricalResult> findCompletedResult(UUID userId, UUID submissionId) {
        if (userId == null || submissionId == null) return Optional.empty();
        return submissionRepository.findByIdAndUserId(submissionId, userId)
                .filter(SpeakingHistoricalResultSource::isCompleted)
                .map(SpeakingHistoricalResultSource::toHistoricalResult);
    }

    @Override
    @Transactional(readOnly = true)
    public List<HistoricalResult> findCompletedUnprocessed(UUID userId, int limit) {
        if (userId == null || limit < 1) return List.of();
        return submissionRepository.findCompletedIdsWithoutMistakeIngestion(userId, limit).stream()
                .map(submissionRepository::findById)
                .flatMap(Optional::stream)
                .filter(SpeakingHistoricalResultSource::isCompleted)
                .map(SpeakingHistoricalResultSource::toHistoricalResult)
                .toList();
    }

    private static boolean isCompleted(SpeakingSubmission submission) {
        return submission.getStatus() == SubmissionStatus.COMPLETED
                && submission.getResultJson() != null;
    }

    private static HistoricalResult toHistoricalResult(SpeakingSubmission submission) {
        return new HistoricalResult(
                submission.getId(),
                submission.getUserId(),
                submission.getIeltsPart(),
                submission.getQuestionText(),
                submission.getResultJson(),
                submission.getCreatedAt());
    }
}
