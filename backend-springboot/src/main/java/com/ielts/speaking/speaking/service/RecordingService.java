package com.ielts.speaking.speaking.service;

import com.ielts.speaking.speaking.dto.SpeakingRecordingResponse;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;

@Service
public class RecordingService {

    private final SpeakingSubmissionRepository submissionRepository;
    private final S3Client s3Client;
    private final String bucketName;

    public RecordingService(
            SpeakingSubmissionRepository submissionRepository,
            S3Client s3Client,
            @Value("${app.s3.bucket-name}") String bucketName
    ) {
        this.submissionRepository = submissionRepository;
        this.s3Client = s3Client;
        this.bucketName = bucketName;
    }

    @Transactional(readOnly = true)
    public List<SpeakingRecordingResponse> list(UUID userId) {
        return submissionRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(RecordingService::hasAudio)
                .map(submission -> new SpeakingRecordingResponse(
                        submission.getId().toString(),
                        submission.getIeltsPart(),
                        submission.getQuestionText(),
                        submission.getDurationSeconds(),
                        submission.getCreatedAt(),
                        sizeOf(submission.getAudioStorageKey())))
                .toList();
    }

    /**
     * Removes only the audio object and its storage reference. The speaking submission, its
     * grade and its feedback stay untouched so the learner keeps the result.
     */
    @Transactional
    public void deleteAudio(UUID userId, UUID submissionId) {
        SpeakingSubmission submission = submissionRepository.findById(submissionId)
                .filter(candidate -> candidate.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Submission not found."));
        String key = submission.getAudioStorageKey();
        if (key == null || key.isBlank()) return;
        try {
            s3Client.deleteObject(DeleteObjectRequest.builder().bucket(bucketName).key(key).build());
        } catch (S3Exception exception) {
            if (exception.statusCode() != 404) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY, "Could not delete recording audio.");
            }
        }
        submission.setAudioStorageKey(null);
        submissionRepository.save(submission);
    }

    private Long sizeOf(String key) {
        try {
            return s3Client.headObject(HeadObjectRequest.builder().bucket(bucketName).key(key).build())
                    .contentLength();
        } catch (S3Exception exception) {
            return null;
        }
    }

    private static boolean hasAudio(SpeakingSubmission submission) {
        String key = submission.getAudioStorageKey();
        return key != null && !key.isBlank();
    }
}
