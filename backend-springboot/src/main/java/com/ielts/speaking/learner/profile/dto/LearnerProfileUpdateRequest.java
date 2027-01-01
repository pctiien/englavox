package com.ielts.speaking.learner.profile.dto;

import com.ielts.speaking.learner.profile.entity.LearnerProfile;
import java.math.BigDecimal;
import java.time.LocalDate;

/** PUT /api/v1/learner/profile. This is a full replacement; nullable target/exam clear them. */
public record LearnerProfileUpdateRequest(
        BigDecimal target_band,
        LocalDate exam_date,
        Integer daily_minutes,
        String timezone,
        String onboarding_status
) {
}
