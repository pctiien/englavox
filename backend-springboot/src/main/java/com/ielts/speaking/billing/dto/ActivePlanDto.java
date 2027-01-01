package com.ielts.speaking.billing.dto;

/** Currently effective plan inside the user's plan queue. */
public record ActivePlanDto(
        String package_code,
        String display_name,
        String starts_at,
        String ends_at
) {
}
