package com.ielts.speaking.roleplay.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.ielts.speaking.roleplay.dto.RoleplayMessageDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Calls DeepSeek's OpenAI-compatible chat completions endpoint for Live AI Roleplay.
 * Grading remains owned by the Python AI worker; this client only generates
 * conversational roleplay replies and never touches grading state or quotas.
 */
@Service
public class DeepSeekRoleplayClient implements RoleplayAiClient {

    private static final Logger log = LoggerFactory.getLogger(DeepSeekRoleplayClient.class);

    private final String apiKey;
    private final String endpoint;
    private final String model;
    private final double temperature;
    private final int maxOutputTokens;
    private final RestClient restClient;

    @Autowired
    public DeepSeekRoleplayClient(
            @Value("${app.roleplay.api-key:}") String apiKey,
            @Value("${app.roleplay.base-url:https://api.deepseek.com}") String baseUrl,
            @Value("${app.roleplay.model:deepseek-chat}") String model,
            @Value("${app.roleplay.connect-timeout-ms:5000}") int connectTimeoutMs,
            @Value("${app.roleplay.read-timeout-ms:30000}") int readTimeoutMs,
            @Value("${app.roleplay.temperature:0.7}") double temperature,
            @Value("${app.roleplay.max-output-tokens:160}") int maxOutputTokens
    ) {
        this(apiKey, chatEndpoint(baseUrl), model, buildRestClient(connectTimeoutMs, readTimeoutMs), temperature, maxOutputTokens);
    }

    /** Visible for tests so a MockRestServiceServer can be bound to the RestClient. */
    DeepSeekRoleplayClient(
            String apiKey,
            String endpoint,
            String model,
            RestClient restClient,
            double temperature,
            int maxOutputTokens
    ) {
        this.apiKey = apiKey;
        this.endpoint = endpoint;
        this.model = model;
        this.restClient = restClient;
        this.temperature = temperature;
        this.maxOutputTokens = maxOutputTokens;
    }

    @Override
    public String generateReply(String systemPrompt, List<RoleplayMessageDto> history) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Roleplay AI is not configured.");
        }

        List<Map<String, String>> messages = new ArrayList<>(history.size() + 1);
        messages.add(Map.of("role", "system", "content", systemPrompt));
        for (RoleplayMessageDto message : history) {
            messages.add(Map.of("role", message.role(), "content", message.content()));
        }

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("temperature", temperature);
        body.put("max_tokens", maxOutputTokens);
        body.put("stream", false);

        try {
            JsonNode response = restClient.post()
                    .uri(endpoint)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .accept(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);

            String content = response == null
                    ? ""
                    : response.path("choices").path(0).path("message").path("content").asText("");
            content = content.trim();
            if (content.isEmpty()) {
                log.warn("DeepSeek roleplay returned an empty response.");
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Roleplay AI returned an empty reply.");
            }
            return content;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (RestClientResponseException e) {
            log.warn("DeepSeek roleplay request failed with HTTP {}.", e.getStatusCode().value());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Roleplay AI is temporarily unavailable.");
        } catch (ResourceAccessException e) {
            log.warn("DeepSeek roleplay request timed out or the network was unavailable.");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Roleplay AI is temporarily unavailable.");
        } catch (Exception e) {
            log.warn("DeepSeek roleplay request failed ({}).", e.getClass().getSimpleName());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Roleplay AI is temporarily unavailable.");
        }
    }

    private static RestClient buildRestClient(int connectTimeoutMs, int readTimeoutMs) {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(connectTimeoutMs);
        factory.setReadTimeout(readTimeoutMs);
        return RestClient.builder().requestFactory(factory).build();
    }

    private static String chatEndpoint(String baseUrl) {
        String base = baseUrl == null ? "" : baseUrl.trim();
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + "/chat/completions";
    }
}
