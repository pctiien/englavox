package com.ielts.speaking.learner.importer.dto;

import java.time.Instant;

public record LegacyNotebookImport(
        String client_id,
        String name,
        Boolean ai_suggested,
        Instant created_at
) {
}
