package com.ielts.speaking.roleplay.service;

import java.util.List;

/** One configurable Live AI Roleplay scenario loaded from scenarios.json. */
public record RoleplayScenario(
        String id,
        String category,
        String title,
        String subtitle,
        String level,
        List<String> levels,
        String opening,
        String placeholder,
        List<String> hints,
        String role,
        String setting,
        Integer maxWords,
        List<String> guidance
) {
}
