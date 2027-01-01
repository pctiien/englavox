package com.ielts.speaking.auth.dto;

public record AuthTokenResponse(
        String access_token,
        String token_type,
        long expires_in,
        String role
) {
}
