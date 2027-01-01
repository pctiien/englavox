package com.ielts.speaking.roleplay.service;

import com.ielts.speaking.roleplay.dto.RoleplayMessageDto;

import java.util.List;

/** Provider boundary for generating the next Live AI Roleplay reply. */
public interface RoleplayAiClient {

    /**
     * Generate the next assistant reply for the supplied system prompt and
     * validated conversation history. The last history item is always a user turn.
     */
    String generateReply(String systemPrompt, List<RoleplayMessageDto> history);
}
