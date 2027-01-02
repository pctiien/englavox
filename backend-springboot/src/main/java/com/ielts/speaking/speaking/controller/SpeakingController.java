package com.ielts.speaking.speaking.controller;

import com.ielts.speaking.speaking.dto.IpaResponse;
import com.ielts.speaking.speaking.dto.JobStatusResponse;
import com.ielts.speaking.speaking.dto.PronunciationHistoryItem;
import com.ielts.speaking.speaking.dto.SubmitAudioResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import com.ielts.speaking.speaking.service.PronunciationCheckService;
import com.ielts.speaking.speaking.service.SpeakingSubmissionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@Tag(name = "Speaking", description = "Audio submission, grading status and history")
@RestController
@RequestMapping("/api/v1/speaking")
public class SpeakingController {

    private final SpeakingSubmissionService submissionService;
    private final SpeakingSubmissionRepository submissionRepository;
    private final PronunciationCheckService pronunciationCheckService;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final S3Client s3Client;

    @org.springframework.beans.factory.annotation.Value("${app.s3.bucket-name}")
    private String bucketName;

    public SpeakingController(
            SpeakingSubmissionService submissionService,
            SpeakingSubmissionRepository submissionRepository,
            PronunciationCheckService pronunciationCheckService,
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            S3Client s3Client
    ) {
        this.submissionService = submissionService;
        this.submissionRepository = submissionRepository;
        this.pronunciationCheckService = pronunciationCheckService;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.s3Client = s3Client;
    }

    @Operation(summary = "Submit speaking audio",
            description = "Validates the audio server-side with ffprobe, deducts atomic quota/credit, "
                    + "uploads to S3 and pushes a grading job to Redis. Returns accepted job id.")
    @PostMapping(value = "/submit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SubmitAudioResponse> submitAudio(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("ielts_part") String ieltsPart,
            @RequestParam("question") String question,
            @RequestParam("audio") MultipartFile audioFile,
            @RequestParam(value = "retry_source_job_id", required = false) UUID retrySourceJobId,
            @RequestParam(value = "retry_fix_id", required = false) UUID retryFixId
    ) {
        SubmitAudioResponse response = submissionService.submitSpeakingAudio(
                userId, ieltsPart, question, audioFile, retrySourceJobId, retryFixId);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @Operation(summary = "Get grading job status",
            description = "Returns cached worker status (job_status:{jobId}) or persisted submission status/result.")
    @GetMapping("/status/{jobId}")
    public ResponseEntity<?> getJobStatus(
            @AuthenticationPrincipal UUID userId,
            @PathVariable String jobId
    ) throws Exception {
        SpeakingSubmission submission = submissionRepository.findById(UUID.fromString(jobId))
                .filter(s -> s.getUserId().equals(userId))
                .orElse(null);
        if (submission == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Submission not found."));
        }

        String rawJson = redisTemplate.opsForValue().get("job_status:" + jobId);
        if (rawJson != null) {
            return ResponseEntity.ok(objectMapper.readTree(rawJson));
        }
        JobStatusResponse body = new JobStatusResponse(
                jobId,
                submission.getStatus().name(),
                submission.getResultJson());
        return ResponseEntity.ok(body);
    }

    @Operation(summary = "Stream the audio of a submission",
            description = "Returns the owner's original recording (AAC/MP3) from object storage. "
                    + "Only the owner of the submission can access it.")
    @GetMapping("/{jobId}/audio")
    public void getSubmissionAudio(
            @AuthenticationPrincipal UUID userId,
            @PathVariable String jobId,
            HttpServletResponse response
    ) throws IOException {
        SpeakingSubmission submission = submissionRepository.findById(UUID.fromString(jobId))
                .filter(s -> s.getUserId().equals(userId))
                .orElse(null);
        if (submission == null) {
            response.sendError(HttpStatus.NOT_FOUND.value());
            return;
        }
        String audioStorageKey = submission.getAudioStorageKey();
        if (audioStorageKey == null || audioStorageKey.isBlank()) {
            response.sendError(HttpStatus.NOT_FOUND.value());
            return;
        }
        try {
            java.nio.file.Path temp = java.nio.file.Files.createTempFile("ielts-audio-", ".tmp");
            try {
                try (ResponseInputStream<GetObjectResponse> obj = s3Client.getObject(
                        GetObjectRequest.builder().bucket(bucketName).key(audioStorageKey).build())) {
                    java.nio.file.Files.copy(obj, temp, java.nio.file.StandardCopyOption.REPLACE_EXISTING);
                    String contentType = obj.response().contentType();
                    if (contentType != null && !contentType.isBlank()) {
                        response.setContentType(contentType);
                    } else {
                        response.setContentType("audio/mpeg");
                    }
                }
                response.setHeader("Accept-Ranges", "bytes");
                response.setHeader("Cache-Control", "private, max-age=3600");
                response.setContentLengthLong(java.nio.file.Files.size(temp));
                try (java.io.InputStream in = java.nio.file.Files.newInputStream(temp)) {
                    org.springframework.util.StreamUtils.copy(in, response.getOutputStream());
                }
            } finally {
                java.nio.file.Files.deleteIfExists(temp);
            }
        } catch (S3Exception e) {
            response.sendError(HttpStatus.NOT_FOUND.value());
        }
    }

    @Operation(summary = "Get my submission history",
            description = "Lists the authenticated user's submissions, newest first.")
    @GetMapping("/history")
    public ResponseEntity<List<PronunciationHistoryItem>> getHistory(@AuthenticationPrincipal UUID userId) {
        List<PronunciationHistoryItem> history = submissionRepository
                .findByUserIdOrderByCreatedAtDesc(userId)
                .stream()
                .map(SpeakingController::toHistoryItem)
                .toList();
        return ResponseEntity.ok(history);
    }

    @Operation(summary = "Check pronunciation of a single word",
            description = "Uploads a short word recording and queues a fast phoneme-level check. "
                    + "Poll GET /pronunciation-check/{checkId} for the per-phoneme result.")
    @PostMapping(value = "/pronunciation-check", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<com.ielts.speaking.speaking.dto.PronunciationSubmitResponse> startPronunciationCheck(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("word") String word,
            @RequestParam("audio") MultipartFile audio
    ) {
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(pronunciationCheckService.requestCheck(userId, word, audio));
    }

    @Operation(summary = "Check pronunciation of a short phrase",
            description = "Uploads a short chunk recording and queues a phoneme-level check. "
                    + "Returns transient per-word IPA and phoneme scores for the short-shadowing step.")
    @PostMapping(value = "/pronunciation-check/phrase", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<com.ielts.speaking.speaking.dto.PronunciationSubmitResponse> startPhraseCheck(
            @AuthenticationPrincipal UUID userId,
            @RequestParam("text") String text,
            @RequestParam("audio") MultipartFile audio
    ) {
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(pronunciationCheckService.requestPhraseCheck(userId, text, audio));
    }

    @Operation(summary = "Get IPA transcription for English text",
            description = "Computes IPA via the worker g2p model (used by the vocabulary notebook). "
                    + "Returns an empty string when unavailable.")
    @GetMapping("/ipa")
    public ResponseEntity<IpaResponse> ipaForText(@RequestParam("text") String text) {
        String ipa = pronunciationCheckService.ipaForText(text);
        return ResponseEntity.ok(new IpaResponse(text, ipa));
    }

    @Operation(summary = "Get pronunciation check result")
    @GetMapping("/pronunciation-check/{checkId}")
    public ResponseEntity<Map<String, Object>> getPronunciationCheck(@PathVariable String checkId) {
        return ResponseEntity.ok(pronunciationCheckService.getCheckResult(checkId));
    }

    private static PronunciationHistoryItem toHistoryItem(SpeakingSubmission s) {
        return new PronunciationHistoryItem(
                s.getId().toString(),
                s.getIeltsPart(),
                s.getQuestionText(),
                s.getDurationSeconds(),
                s.getStatus().name(),
                s.getOverallBand(),
                s.getCreatedAt(),
                s.getAudioStorageKey() != null && !s.getAudioStorageKey().isBlank());
    }
}
