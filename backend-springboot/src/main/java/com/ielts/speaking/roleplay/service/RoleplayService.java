package com.ielts.speaking.roleplay.service;

import com.ielts.speaking.roleplay.dto.RoleplayMessageDto;
import com.ielts.speaking.roleplay.dto.RoleplayReplyResponse;
import com.ielts.speaking.roleplay.dto.RoleplayRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/** Validates a Live AI Roleplay request and asks the AI provider for the next reply. */
@Service
public class RoleplayService {

    private static final Logger log = LoggerFactory.getLogger(RoleplayService.class);

    private final RoleplayAiClient aiClient;
    private final RoleplayQuotaService quotaService;
    private final RoleplayScenarioCatalog scenarioCatalog;
    private final int maxHistoryMessages;
    private final int maxRequestMessages;
    private final int maxMessageChars;

    public RoleplayService(
            RoleplayAiClient aiClient,
            RoleplayQuotaService quotaService,
            RoleplayScenarioCatalog scenarioCatalog,
            @Value("${app.roleplay.max-history-messages:24}") int maxHistoryMessages,
            @Value("${app.roleplay.max-request-messages:80}") int maxRequestMessages,
            @Value("${app.roleplay.max-message-chars:1000}") int maxMessageChars
    ) {
        this.aiClient = aiClient;
        this.quotaService = quotaService;
        this.scenarioCatalog = scenarioCatalog;
        this.maxHistoryMessages = maxHistoryMessages;
        this.maxRequestMessages = maxRequestMessages;
        this.maxMessageChars = maxMessageChars;
    }

    public RoleplayReplyResponse reply(UUID userId, RoleplayRequest request) {
        if (request == null || request.scenario_id() == null || request.scenario_id().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scenario_id is required.");
        }
        RoleplayScenario scenario = scenarioCatalog.find(request.scenario_id())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown roleplay scenario."));
        String level;
        try {
            level = scenarioCatalog.resolveLevel(scenario, request.level());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported roleplay level.");
        }

        List<RoleplayMessageDto> input = request.messages();
        if (input == null || input.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "messages are required.");
        }
        if (input.size() > maxRequestMessages) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Too many messages.");
        }

        List<RoleplayMessageDto> normalized = new ArrayList<>(input.size());
        for (RoleplayMessageDto message : input) {
            if (message == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "messages must not contain null items.");
            }
            String role = message.role() == null ? "" : message.role().trim().toLowerCase(Locale.ROOT);
            if (!role.equals("user") && !role.equals("assistant")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "message role must be user or assistant.");
            }
            if (message.content() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "message content is required.");
            }
            String content = message.content().trim();
            if (content.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "message content must not be empty.");
            }
            if (content.length() > maxMessageChars) {
                if (role.equals("user")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "message content exceeds " + maxMessageChars + " characters.");
                }
                // Provider replies are kept short by the prompt and output-token cap. If one
                // ever runs long, trim it from the history instead of making the whole
                // session unrecoverable on the next turn.
                content = content.substring(0, maxMessageChars);
            }
            normalized.add(new RoleplayMessageDto(role, content));
        }
        if (!"user".equals(normalized.get(normalized.size() - 1).role())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "the last message must be from the user.");
        }

        int from = Math.max(0, normalized.size() - maxHistoryMessages);
        List<RoleplayMessageDto> history = List.copyOf(normalized.subList(from, normalized.size()));

        RoleplayQuotaService.Quota quota = quotaService.consume(userId);
        String reply;
        try {
            reply = aiClient.generateReply(scenarioCatalog.systemPrompt(scenario, level), history);
            if (reply == null || reply.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Roleplay AI returned an empty reply.");
            }
        } catch (RuntimeException e) {
            try {
                quotaService.refund(userId);
            } catch (RuntimeException refundError) {
                log.warn("Failed to refund roleplay quota after provider failure ({}).",
                        refundError.getClass().getSimpleName());
            }
            throw e;
        }
        return new RoleplayReplyResponse(reply.trim(), quota.dailyLimit(), quota.remainingToday());
    }
}
