package com.ielts.speaking.learner.importer.dto;

public record LegacyImportResponse(
        int notebooks_imported,
        int entries_imported,
        int reviews_imported,
        int mock_sessions_imported,
        int skipped
) {
}
