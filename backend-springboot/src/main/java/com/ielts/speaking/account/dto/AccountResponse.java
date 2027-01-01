package com.ielts.speaking.account.dto;
import com.ielts.speaking.billing.dto.PlanQueueItemDto;
import com.ielts.speaking.billing.dto.ActivePlanDto;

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
