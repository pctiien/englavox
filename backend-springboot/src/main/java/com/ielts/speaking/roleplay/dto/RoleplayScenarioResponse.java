package com.ielts.speaking.roleplay.dto;

import java.util.List;

/** GET /api/v1/roleplay/scenarios response item. Internal prompt fields are not exposed. */
public record RoleplayScenarioResponse(
        String id,
        String category,
        String title,
        String subtitle,
        String level,
        List<String> levels,
        String opening,
        String placeholder,
        List<String> hints
) {
}
