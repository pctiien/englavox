package com.ielts.speaking.dto;

import java.util.List;

/** POST /api/v1/roleplay/reply request. */
public record RoleplayRequest(
        String scenario_id,
        List<RoleplayMessageDto> messages,
        String level
) {
}
