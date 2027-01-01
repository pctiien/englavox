package com.ielts.speaking.billing.dto;

/**
 * Create/update body for an admin discount. Nullable fields keep the default on update
 * when omitted (the field is absent); use empty string / null explicitly to clear.
 */
public record DiscountRequest(
        String name,
        String discount_type,
        Long discount_value,
        String package_code,
        String code,
        Boolean enabled,
        String starts_at,
        String ends_at,
        Integer max_uses
) {
}
