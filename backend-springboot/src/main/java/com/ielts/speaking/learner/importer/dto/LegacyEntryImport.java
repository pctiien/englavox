package com.ielts.speaking.learner.importer.dto;

import java.time.Instant;

public record LegacyEntryImport(
        String client_id,
        String client_notebook_id,
        String phrase,
        String meaning,
        String ipa,
        String source,
        String question,
        Instant created_at
) {
}
