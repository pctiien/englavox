package com.ielts.speaking.billing.dto;

/** Response of GET /api/v1/payments/orders/{orderCode}/status. */
public record OrderStatusResponse(
        long order_code,
        String package_code,
        String package_name,
        long amount_vnd,
        long discount_vnd,
        String status,
        String paid_at,
        String transfer_note,
        String vietqr_url,
        String bank_name,
        String bank_code,
        String account_number,
        String account_name,
        int credits_granted,
        int plan_extension_days,
        String plan_expires_at
) {
}
