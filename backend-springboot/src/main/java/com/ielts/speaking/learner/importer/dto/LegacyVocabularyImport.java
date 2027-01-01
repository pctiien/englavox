package com.ielts.speaking.learner.importer.dto;

import java.util.List;

public record LegacyVocabularyImport(
        List<LegacyNotebookImport> notebooks,
        List<LegacyEntryImport> entries,
        List<LegacyReviewImport> reviews
) {
}
