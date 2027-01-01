package com.ielts.speaking.speaking.service;

import com.ielts.speaking.speaking.dto.SpeakingRecordingResponse;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.entity.SubmissionStatus;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RecordingServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID SUBMISSION_ID = UUID.fromString("66666666-6666-6666-6666-666666666666");
    private static final String BUCKET = "test-bucket";

    private SpeakingSubmissionRepository repository;
    private S3Client s3Client;
    private RecordingService service;

    @BeforeEach
    void setUp() {
        repository = Mockito.mock(SpeakingSubmissionRepository.class);
        s3Client = Mockito.mock(S3Client.class);
        service = new RecordingService(repository, s3Client, BUCKET);
    }

    @Test
    void listsOnlyRecordingsThatStillHaveAudioWithTheirSize() {
        SpeakingSubmission active = submission("recordings/one.mp3");
        SpeakingSubmission deleted = submission(null);
        when(repository.findByUserIdOrderByCreatedAtDesc(USER_ID)).thenReturn(List.of(active, deleted));
        when(s3Client.headObject(any(HeadObjectRequest.class)))
                .thenReturn(HeadObjectResponse.builder().contentLength(2048L).build());

        List<SpeakingRecordingResponse> recordings = service.list(USER_ID);

        assertEquals(1, recordings.size());
        SpeakingRecordingResponse response = recordings.get(0);
        assertEquals(SUBMISSION_ID.toString(), response.job_id());
        assertEquals("Part 1", response.ielts_part());
        assertEquals("Do you like music?", response.question());
        assertEquals(42, response.duration_seconds());
        assertNotNull(response.created_at());
        assertEquals(2048L, response.size_bytes());
        ArgumentCaptor<HeadObjectRequest> captor = ArgumentCaptor.forClass(HeadObjectRequest.class);
        verify(s3Client).headObject(captor.capture());
        assertEquals(BUCKET, captor.getValue().bucket());
        assertEquals("recordings/one.mp3", captor.getValue().key());
    }

    @Test
    void deleteAudioRemovesTheObjectButKeepsTheGradeAndFeedback() {
        SpeakingSubmission submission = submission("recordings/one.mp3");
        submission.setStatus(SubmissionStatus.COMPLETED);
        submission.setOverallBand(new BigDecimal("6.5"));
        submission.setResultJson(Map.of("band", 6.5));
        when(repository.findById(SUBMISSION_ID)).thenReturn(Optional.of(submission));

        service.deleteAudio(USER_ID, SUBMISSION_ID);

        ArgumentCaptor<DeleteObjectRequest> captor = ArgumentCaptor.forClass(DeleteObjectRequest.class);
        verify(s3Client).deleteObject(captor.capture());
        assertEquals(BUCKET, captor.getValue().bucket());
        assertEquals("recordings/one.mp3", captor.getValue().key());
        assertNull(submission.getAudioStorageKey());
        assertEquals(SubmissionStatus.COMPLETED, submission.getStatus());
        assertEquals(new BigDecimal("6.5"), submission.getOverallBand());
        assertEquals(Map.of("band", 6.5), submission.getResultJson());
        verify(repository).save(submission);
    }

    @Test
    void deleteAudioIsIdempotentWhenTheRecordingHasNoAudio() {
        SpeakingSubmission submission = submission(null);
        when(repository.findById(SUBMISSION_ID)).thenReturn(Optional.of(submission));

        service.deleteAudio(USER_ID, SUBMISSION_ID);

        verify(s3Client, never()).deleteObject(any(DeleteObjectRequest.class));
        verify(repository, never()).save(submission);
    }

    @Test
    void deleteAudioRejectsAnotherUsersSubmission() {
        when(repository.findById(SUBMISSION_ID)).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.deleteAudio(USER_ID, SUBMISSION_ID));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void deleteAudioKeepsTheReferenceWhenObjectStorageFails() {
        SpeakingSubmission submission = submission("recordings/one.mp3");
        when(repository.findById(SUBMISSION_ID)).thenReturn(Optional.of(submission));
        when(s3Client.deleteObject(any(DeleteObjectRequest.class)))
                .thenThrow(S3Exception.builder().statusCode(500).message("boom").build());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.deleteAudio(USER_ID, SUBMISSION_ID));

        assertEquals(HttpStatus.BAD_GATEWAY, exception.getStatusCode());
        assertEquals("recordings/one.mp3", submission.getAudioStorageKey());
        verify(repository, never()).save(submission);
    }

    private SpeakingSubmission submission(String key) {
        SpeakingSubmission submission = new SpeakingSubmission();
        submission.setId(SUBMISSION_ID);
        submission.setUserId(USER_ID);
        submission.setIeltsPart("Part 1");
        submission.setQuestionText("Do you like music?");
        submission.setDurationSeconds(42);
        submission.setAudioStorageKey(key);
        submission.setCreatedAt(Instant.parse("2027-01-01T10:00:00Z"));
        return submission;
    }
}
