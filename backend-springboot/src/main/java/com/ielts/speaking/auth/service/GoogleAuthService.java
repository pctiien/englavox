package com.ielts.speaking.auth.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@Service
public class GoogleAuthService {

    private static final String TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo?id_token=";

    private final String googleClientId;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public GoogleAuthService(
            @Value("${app.google.client-id}") String googleClientId,
            ObjectMapper objectMapper
    ) {
        this.googleClientId = googleClientId;
        this.restClient = RestClient.create();
        this.objectMapper = objectMapper;
    }

    public record GoogleUserInfo(String sub, String email, boolean emailVerified, String name) {
    }

    public GoogleUserInfo verifyIdToken(String idToken) {
        if (idToken == null || idToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Missing Google ID token.");
        }
        try {
            Map<?, ?> response = restClient.get()
                    .uri(TOKEN_INFO_URL + idToken)
                    .retrieve()
                    .body(Map.class);

            if (response == null) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google ID token.");
            }

            JsonNode node = objectMapper.valueToTree(response);
            String aud = textOrNull(node, "aud");
            if (googleClientId != null && !googleClientId.isBlank() && aud != null && !googleClientId.equals(aud)) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google ID token audience mismatch.");
            }

            String email = textOrNull(node, "email");
            String sub = textOrNull(node, "sub");
            if (sub == null || email == null) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google ID token payload.");
            }

            boolean verified = "true".equalsIgnoreCase(textOrNull(node, "email_verified"));
            return new GoogleUserInfo(sub, email, verified, textOrNull(node, "name"));
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Failed to verify Google ID token.", e);
        }
    }

    private static String textOrNull(JsonNode node, String field) {
        JsonNode value = node.get(field);
        return value == null || value.isNull() ? null : value.asText();
    }
}
