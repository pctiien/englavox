package com.ielts.speaking.learner.importer.dto;

import com.ielts.speaking.learner.mock.dto.MockSessionRequest;
import com.ielts.speaking.learner.mock.entity.MockSession;
import java.util.List;

public record LegacyImportRequest(
        LegacyVocabularyImport vocabulary,
        List<MockSessionRequest> mock_sessions
) {
}
