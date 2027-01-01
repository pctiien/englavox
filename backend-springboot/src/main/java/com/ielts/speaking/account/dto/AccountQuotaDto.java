package com.ielts.speaking.account.dto;

public record AccountQuotaDto(
        String date,
        int free_used_today,
        int free_daily_limit,
        int free_remaining_today,
        boolean trial_active,
        boolean pro_active,
        int max_duration_seconds,
        Integer roleplay_daily_limit,
        Integer roleplay_remaining_today
) {
}
