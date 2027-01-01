package com.ielts.speaking.billing.dto;

/** One entry of the user's purchased-plan queue. */
public record PlanQueueItemDto(
        String id,
        String package_code,
        String display_name,
        String status,
        String starts_at,
        String ends_at
) {
}
