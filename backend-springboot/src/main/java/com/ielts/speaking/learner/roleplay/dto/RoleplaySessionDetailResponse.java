package com.ielts.speaking.learner.roleplay.dto;

import com.ielts.speaking.learner.roleplay.entity.RoleplayMessage;
import com.ielts.speaking.learner.roleplay.entity.RoleplaySession;
import java.util.List;

public record RoleplaySessionDetailResponse(
        RoleplaySessionResponse session,
        List<RoleplayMessageResponse> messages
) {
}
