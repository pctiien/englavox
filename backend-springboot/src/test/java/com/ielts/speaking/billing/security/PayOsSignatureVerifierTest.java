package com.ielts.speaking.billing.security;

import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class PayOsSignatureVerifierTest {

    private static final String CHECKSUM_KEY = "test-checksum-key";

    private final PayOsSignatureVerifier verifier = new PayOsSignatureVerifier(CHECKSUM_KEY);

    @Test
    void canonicalStringSortsKeysAlphabetically() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("orderCode", "12345678");
        data.put("amount", "49000");
        data.put("description", "IELTS12345678");
        data.put("code", "00");

        String canonical = verifier.buildCanonicalString(data);
        assertEquals("amount=49000&code=00&description=IELTS12345678&orderCode=12345678", canonical);
    }

    @Test
    void verifiesValidSignature() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("orderCode", "12345678");
        data.put("amount", "49000");

        String signature = PayOsSignatureVerifier.hmacSha256Hex(
                verifier.buildCanonicalString(data), CHECKSUM_KEY);

        assertTrue(verifier.verify(data, signature));
        assertTrue(verifier.verify(data, signature.toUpperCase()));
    }

    @Test
    void rejectsInvalidAndMissingSignature() {
        Map<String, Object> data = Map.of("orderCode", "12345678", "amount", "49000");
        assertFalse(verifier.verify(data, "deadbeef"));
        assertFalse(verifier.verify(data, null));
        assertFalse(verifier.verify(data, ""));
    }

    @Test
    void rejectsTamperedData() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("orderCode", "12345678");
        data.put("amount", "49000");
        String signature = PayOsSignatureVerifier.hmacSha256Hex(
                verifier.buildCanonicalString(data), CHECKSUM_KEY);

        Map<String, Object> tampered = new LinkedHashMap<>(data);
        tampered.put("amount", "1");
        assertFalse(verifier.verify(tampered, signature));
    }
}
