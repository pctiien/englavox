package com.ielts.speaking.billing.dto;

import java.util.List;

/** Response of POST /api/v1/payments/create-order (field names mirror the JSON contract). */
public record OrderCreateResponse(
        long order_code,
        String package_code,
        String package_name,
        long amount_vnd,
        long original_amount_vnd,
        long discount_vnd,
        String discount_name,
        String status,
        String transfer_note,
        String vietqr_url,
        String bank_name,
        String bank_code,
        String account_number,
        String account_name,
        int credits_granted,
        int plan_extension_days,
        String plan_expires_at,
        String projected_plan_expires_at,
        String current_plan_expires_at,
        List<String> pending_plans
) {
}
