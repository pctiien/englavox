package com.ielts.speaking.learner.profile.service;

import com.ielts.speaking.learner.profile.dto.LearnerProfileResponse;
import com.ielts.speaking.learner.profile.dto.LearnerProfileUpdateRequest;
import com.ielts.speaking.learner.profile.entity.LearnerProfile;
import com.ielts.speaking.learner.profile.repository.LearnerProfileRepository;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class LearnerProfileService {

    private static final Set<String> ONBOARDING_STATUSES =
            Set.of("NOT_STARTED", "IN_PROGRESS", "COMPLETED");
    private static final ZoneId DEFAULT_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final BigDecimal HALF_BAND = new BigDecimal("0.5");
    private static final BigDecimal MIN_TARGET_BAND = new BigDecimal("4.0");
    private static final BigDecimal MAX_TARGET_BAND = new BigDecimal("9.0");

    private final LearnerProfileRepository repository;

    public LearnerProfileService(LearnerProfileRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public LearnerProfileResponse getProfile(UUID userId) {
        return repository.findById(userId)
                .map(this::toResponse)
                .orElseGet(() -> defaultResponse(userId));
    }

    @Transactional
    public LearnerProfileResponse updateProfile(UUID userId, LearnerProfileUpdateRequest request) {
        if (request == null) {
            throw badRequest("Profile payload is required.");
        }
        if (request.daily_minutes() == null || request.timezone() == null
                || request.onboarding_status() == null) {
            throw badRequest("daily_minutes, timezone and onboarding_status are required.");
        }
        if (request.daily_minutes() < 5 || request.daily_minutes() > 120) {
            throw badRequest("daily_minutes must be between 5 and 120.");
        }
        String timezone = request.timezone().trim();
        ZoneId zone;
        try {
            zone = ZoneId.of(timezone);
        } catch (DateTimeException exception) {
            throw badRequest("timezone is not a valid IANA time zone.");
        }
        String onboarding = request.onboarding_status().trim();
        if (!ONBOARDING_STATUSES.contains(onboarding)) {
            throw badRequest("onboarding_status is not supported.");
        }
        BigDecimal targetBand = request.target_band();
        if (targetBand != null) {
            if (targetBand.compareTo(MIN_TARGET_BAND) < 0
                    || targetBand.compareTo(MAX_TARGET_BAND) > 0
                    || targetBand.remainder(HALF_BAND).compareTo(BigDecimal.ZERO) != 0) {
                throw badRequest("target_band must be between 4.0 and 9.0 in 0.5 increments.");
            }
        }
        LocalDate examDate = request.exam_date();
        if (examDate != null && examDate.isBefore(LocalDate.now(zone))) {
            throw badRequest("exam_date cannot be in the past.");
        }

        LearnerProfile profile = repository.findById(userId).orElseGet(() -> {
            LearnerProfile created = new LearnerProfile();
            created.setUserId(userId);
            created.setCreatedAt(Instant.now());
            return created;
        });
        Instant now = Instant.now();
        profile.setTargetBand(targetBand);
        profile.setExamDate(examDate);
        profile.setDailyMinutes(request.daily_minutes());
        profile.setTimezone(timezone);
        profile.setOnboardingStatus(onboarding);
        profile.setUpdatedAt(now);
        return toResponse(repository.save(profile));
    }

    private LearnerProfileResponse defaultResponse(UUID userId) {
        return new LearnerProfileResponse(
                userId, null, null, 10, DEFAULT_ZONE.getId(), "NOT_STARTED", null, null);
    }

    private LearnerProfileResponse toResponse(LearnerProfile profile) {
        return new LearnerProfileResponse(
                profile.getUserId(),
                profile.getTargetBand(),
                profile.getExamDate(),
                profile.getDailyMinutes() == null ? 10 : profile.getDailyMinutes(),
                profile.getTimezone() == null ? DEFAULT_ZONE.getId() : profile.getTimezone(),
                profile.getOnboardingStatus() == null ? "NOT_STARTED" : profile.getOnboardingStatus(),
                profile.getCreatedAt(),
                profile.getUpdatedAt());
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
