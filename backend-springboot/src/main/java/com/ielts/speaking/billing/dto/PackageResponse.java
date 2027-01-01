package com.ielts.speaking.billing.dto;

/** One purchasable plan with its currently active discount (GET /api/v1/payments/packages). */
public record PackageResponse(
        String code,
        String name,
        String description,
        long price_vnd,
        long discount_vnd,
        long final_price_vnd,
        String discount_name,
        String discount_type,
        Long discount_value,
        String discount_ends_at,
        int duration_days
) {
}
