package com.ielts.speaking.learner.profile.dto;

import com.ielts.speaking.learner.profile.entity.LearnerProfile;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** GET/PUT /api/v1/learner/profile response. */
public record LearnerProfileResponse(
        UUID user_id,
        BigDecimal target_band,
        LocalDate exam_date,
        int daily_minutes,
        String timezone,
        String onboarding_status,
        Instant created_at,
        Instant updated_at
) {
}
