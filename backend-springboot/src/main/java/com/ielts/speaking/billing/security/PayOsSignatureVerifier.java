package com.ielts.speaking.billing.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import java.util.TreeMap;

@Component
public class PayOsSignatureVerifier {

    private final String checksumKey;

    public PayOsSignatureVerifier(@Value("${app.payos.checksum-key}") String checksumKey) {
        this.checksumKey = checksumKey;
    }

    /**
     * Verifies a PayOS webhook signature over the canonical alphabetically-sorted key/value query string.
     * PayOS formats the signed data as key=value joined by '&' with keys sorted ascending.
     */
    public boolean verify(Map<String, Object> data, String signature) {
        if (signature == null || signature.isBlank() || checksumKey == null || checksumKey.isBlank()) {
            return false;
        }
        String canonical = buildCanonicalString(data);
        String expected = hmacSha256Hex(canonical, checksumKey);
        return MessageDigest.isEqual(
                expected.getBytes(StandardCharsets.UTF_8),
                signature.toLowerCase().getBytes(StandardCharsets.UTF_8)
        );
    }

    String buildCanonicalString(Map<String, Object> data) {
        TreeMap<String, Object> sorted = new TreeMap<>(data);
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, Object> entry : sorted.entrySet()) {
            Object value = entry.getValue();
            if (value == null) {
                continue;
            }
            if (sb.length() > 0) {
                sb.append('&');
            }
            sb.append(entry.getKey()).append('=').append(value);
        }
        return sb.toString();
    }

    static String hmacSha256Hex(String data, String key) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder(raw.length * 2);
            for (byte b : raw) {
                hex.append(String.format("%02x", b));
            }
            return hex.toString();
        } catch (Exception e) {
            throw new IllegalStateException("Failed to compute PayOS HMAC signature.", e);
        }
    }
}
