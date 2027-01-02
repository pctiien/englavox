package com.ielts.speaking.learner.srs.entity;

import java.util.Locale;

/** The two card sources in the shared SRS queue. */
public enum SrsCardType {
    MISTAKE("mistake"),
    PHRASE("phrase");

    private final String wireName;

    SrsCardType(String wireName) {
        this.wireName = wireName;
    }

    public String wireName() {
        return wireName;
    }

    public static SrsCardType fromWire(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String value = raw.trim().toLowerCase(Locale.ROOT);
        return switch (value) {
            case "mistake", "mistakes" -> MISTAKE;
            case "phrase", "phrases", "saved" -> PHRASE;
            default -> throw new IllegalArgumentException("Unsupported SRS card type.");
        };
    }
}
