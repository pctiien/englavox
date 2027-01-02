package com.ielts.speaking.speaking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.learner.events.event.RetryStartedEvent;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeOccurrenceRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import com.ielts.speaking.speaking.dto.SubmitAudioResponse;
import com.ielts.speaking.identity.entity.PlanType;
import com.ielts.speaking.quota.entity.QuotaSource;
import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import com.ielts.speaking.speaking.entity.SubmissionStatus;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.speaking.repository.SpeakingSubmissionRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
public class SpeakingSubmissionService {

    private static final int FREE_DAILY_LIMIT = 7;
    private static final int FREE_MAX_DURATION_SEC = 65;
    private static final int PRO_MAX_DURATION_SEC = 185;
    private static final long MAX_QUEUE_BACKLOG = 30;
    private static final String REDIS_QUEUE_KEY = "speaking_jobs_queue";
    private static final Set<String> ALLOWED_EXT = Set.of(".mp3", ".wav", ".m4a", ".webm", ".ogg");

    private final UserRepository userRepository;
    private final QuotaRepository quotaRepository;
    private final SpeakingSubmissionRepository submissionRepository;
    private final AudioDurationService durationService;
    private final S3Client s3Client;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final MistakeRepository mistakeRepository;
    private final MistakeOccurrenceRepository mistakeOccurrenceRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Value("${app.s3.bucket-name}")
    private String bucketName;

    public SpeakingSubmissionService(
            UserRepository userRepository,
            QuotaRepository quotaRepository,
            SpeakingSubmissionRepository submissionRepository,
            AudioDurationService durationService,
            S3Client s3Client,
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            MistakeRepository mistakeRepository,
            MistakeOccurrenceRepository mistakeOccurrenceRepository,
            ApplicationEventPublisher eventPublisher
    ) {
        this.userRepository = userRepository;
        this.quotaRepository = quotaRepository;
        this.submissionRepository = submissionRepository;
        this.durationService = durationService;
        this.s3Client = s3Client;
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.mistakeRepository = mistakeRepository;
        this.mistakeOccurrenceRepository = mistakeOccurrenceRepository;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    public SubmitAudioResponse submitSpeakingAudio(
            UUID userId,
            String ieltsPart,
            String questionText,
            MultipartFile audioFile
    ) {
        return submitSpeakingAudio(userId, ieltsPart, questionText, audioFile, null, null);
    }

    @Transactional
    public SubmitAudioResponse submitSpeakingAudio(
            UUID userId,
            String ieltsPart,
            String questionText,
            MultipartFile audioFile,
            UUID retrySourceJobId,
            UUID retryFixId
    ) {
        RetryContext retry = validateRetry(userId, retrySourceJobId, retryFixId);
        Long queueSize = redisTemplate.opsForList().size(REDIS_QUEUE_KEY);
        if (queueSize != null && queueSize >= MAX_QUEUE_BACKLOG) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "The AI grading service is overloaded. Please try again in 1 minute.");
        }

        if (audioFile.isEmpty() || audioFile.getSize() > 15 * 1024 * 1024) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio file is empty or exceeds 15MB.");
        }
        String originalFilename = audioFile.getOriginalFilename() != null ? audioFile.getOriginalFilename() : "audio.mp3";
        String ext = originalFilename.contains(".")
                ? originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase()
                : ".mp3";
        if (!ALLOWED_EXT.contains(ext)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported file format: " + ext);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

        boolean isProActive = user.getPlanType() != null && user.getPlanType().isPro()
                && user.getPlanExpiresAt() != null
                && user.getPlanExpiresAt().isAfter(Instant.now());

        Path tempFile = null;
        try {
            tempFile = Files.createTempFile("upload_", ext);
            audioFile.transferTo(tempFile);
            int actualDuration = durationService.getExactDurationSeconds(tempFile);

            if (actualDuration < 3) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio is too short (minimum 3 seconds).");
            }

            int maxAllowedDuration = isProActive ? PRO_MAX_DURATION_SEC : FREE_MAX_DURATION_SEC;
            if (actualDuration > maxAllowedDuration) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        String.format("Audio duration (%ds) exceeds your plan limit (max %ds).",
                                actualDuration, maxAllowedDuration));
            }

            QuotaSource quotaSource = deductUserQuota(user, isProActive, actualDuration);

            UUID submissionId = UUID.randomUUID();
            String s3Key = String.format("submissions/%s/%s%s", userId, submissionId, ext);

            s3Client.putObject(
                    PutObjectRequest.builder()
                            .bucket(bucketName)
                            .key(s3Key)
                            .contentType(audioFile.getContentType())
                            .build(),
                    RequestBody.fromFile(tempFile)
            );

            SpeakingSubmission submission = new SpeakingSubmission();
            submission.setId(submissionId);
            submission.setUserId(userId);
            submission.setIeltsPart(ieltsPart);
            submission.setQuestionText(questionText);
            submission.setAudioStorageKey(s3Key);
            submission.setDurationSeconds(actualDuration);
            submission.setQuotaSource(quotaSource);
            submission.setStatus(SubmissionStatus.PENDING);
            submissionRepository.save(submission);

            Map<String, Object> jobPayload = Map.of(
                    "job_id", submissionId.toString(),
                    "user_id", userId.toString(),
                    "ielts_part", ieltsPart,
                    "question", questionText,
                    "s3_key", s3Key,
                    "created_at", Instant.now().getEpochSecond()
            );
            redisTemplate.opsForList().leftPush(REDIS_QUEUE_KEY, objectMapper.writeValueAsString(jobPayload));

            if (retry != null) {
                eventPublisher.publishEvent(new RetryStartedEvent(
                        userId,
                        retry.sourceId(),
                        submissionId,
                        retry.fixId(),
                        retry.fixType(),
                        retry.criterionKey(),
                        ieltsPart,
                        Instant.now()));
            }

            return new SubmitAudioResponse(
                    submissionId.toString(),
                    SubmissionStatus.PENDING.name(),
                    actualDuration,
                    quotaSource.name()
            );

        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "System error while processing submission.", e);
        } finally {
            if (tempFile != null) {
                try { Files.deleteIfExists(tempFile); } catch (Exception ignored) {}
            }
        }
    }

    private RetryContext validateRetry(UUID userId, UUID sourceId, UUID fixId) {
        if (sourceId == null && fixId == null) return null;
        if (sourceId == null || fixId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "retry_source_job_id and retry_fix_id must be provided together.");
        }
        SpeakingSubmission source = submissionRepository.findByIdAndUserId(sourceId, userId)
                .filter(candidate -> candidate.getStatus() == SubmissionStatus.COMPLETED)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Retry source attempt was not found."));
        Mistake fix = mistakeRepository.findByIdAndUserId(fixId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Retry fix was not found."));
        boolean linked = mistakeOccurrenceRepository.findBySubmissionId(source.getId()).stream()
                .anyMatch(occurrence -> fixId.equals(occurrence.getMistakeId()));
        if (!linked) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Retry fix is not linked to the source attempt.");
        }
        String type = fix.getType().name().toLowerCase(Locale.ROOT);
        String criterionKey = criterionKey(fix.getType());
        return new RetryContext(source.getId(), fix.getId(), type, criterionKey);
    }

    private static String criterionKey(MistakeType type) {
        return switch (type) {
            case PRONUNCIATION -> "pronunciation";
            case GRAMMAR -> "grammatical_range_accuracy";
            case VOCABULARY -> "lexical_resource";
        };
    }

    private record RetryContext(
            UUID sourceId,
            UUID fixId,
            String fixType,
            String criterionKey
    ) {
    }

    private QuotaSource deductUserQuota(User user, boolean isProActive, int durationSeconds) {
        if (isProActive) {
            return QuotaSource.PRO_SUB;
        }

        if (user.getTrialEndsAt() != null && user.getTrialEndsAt().isAfter(Instant.now())) {
            LocalDate todayVn = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
            quotaRepository.initDailyQuotaIfAbsent(user.getId(), todayVn);
            int updated = quotaRepository.consumeDailyFreeQuota(user.getId(), todayVn, durationSeconds, FREE_DAILY_LIMIT);
            if (updated > 0) {
                return QuotaSource.FREE_DAILY;
            }
        }

        int creditUpdated = quotaRepository.consumePaidCredit(user.getId());
        if (creditUpdated > 0) {
            return QuotaSource.PAID_CREDIT;
        }

        throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,
                "You have used all free gradings for today. Please upgrade to Pro or buy more credits.");
    }
}
