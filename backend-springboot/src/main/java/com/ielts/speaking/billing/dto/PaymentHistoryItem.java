package com.ielts.speaking.billing.dto;

/** One row of GET /api/v1/payments/history. */
public record PaymentHistoryItem(
        long order_code,
        String package_code,
        String package_name,
        long amount_vnd,
        long discount_vnd,
        String status,
        String paid_at,
        String created_at
) {
}
