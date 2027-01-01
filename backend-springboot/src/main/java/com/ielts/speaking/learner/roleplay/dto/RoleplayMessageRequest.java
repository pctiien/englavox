package com.ielts.speaking.learner.roleplay.dto;

import com.ielts.speaking.learner.roleplay.entity.RoleplayMessage;

public record RoleplayMessageRequest(
        String role,
        String content
) {
}
