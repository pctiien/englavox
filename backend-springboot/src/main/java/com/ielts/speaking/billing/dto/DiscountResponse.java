package com.ielts.speaking.billing.dto;

/** Admin discount view. */
public record DiscountResponse(
        String id,
        String name,
        String discount_type,
        long discount_value,
        String package_code,
        String code,
        boolean enabled,
        String starts_at,
        String ends_at,
        Integer max_uses,
        int used_count,
        boolean active_now,
        String created_at
) {
}
