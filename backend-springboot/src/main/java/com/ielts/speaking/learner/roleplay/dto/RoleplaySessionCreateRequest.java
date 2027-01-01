package com.ielts.speaking.learner.roleplay.dto;

import com.ielts.speaking.learner.roleplay.entity.RoleplaySession;

public record RoleplaySessionCreateRequest(
        String scenario_id,
        String scenario_title,
        String level,
        String opening_message
) {
}
