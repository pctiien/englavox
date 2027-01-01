package com.ielts.speaking.auth.dto;

public record GoogleAuthRequest(
        String idToken,
        String deviceFingerprint
) {
}
