package com.ielts.speaking.dto;

public record GoogleAuthRequest(
        String idToken,
        String deviceFingerprint
) {
}
