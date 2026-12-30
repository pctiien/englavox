package com.ielts.speaking.dto;

import java.util.List;

/** GET /api/v1/me response. */
public record AccountResponse(
        String id,
        String email,
        String role,
        String plan_type,
        String plan_name,
        String plan_expires_at,
        int paid_credits,
        String trial_ends_at,
        boolean is_banned,
        AccountQuotaDto quota,
        List<PlanQueueItemDto> plan_queue,
        ActivePlanDto active_plan
) {
}
