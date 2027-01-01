package com.ielts.speaking.learner.roleplay.dto;

import com.ielts.speaking.learner.roleplay.entity.RoleplaySession;
import java.time.Instant;
import java.util.UUID;

public record RoleplaySessionResponse(
        UUID id,
        String scenario_id,
        String scenario_title,
        String level,
        Instant started_at,
        Instant ended_at,
        int message_count
) {
}
