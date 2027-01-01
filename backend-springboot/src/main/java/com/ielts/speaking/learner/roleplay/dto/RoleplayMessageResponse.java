package com.ielts.speaking.learner.roleplay.dto;

import com.ielts.speaking.learner.roleplay.entity.RoleplayMessage;
import java.time.Instant;

public record RoleplayMessageResponse(
        Long id,
        String role,
        String content,
        int seq,
        Instant created_at
) {
}
