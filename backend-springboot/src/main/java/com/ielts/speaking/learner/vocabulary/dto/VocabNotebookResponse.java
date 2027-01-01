package com.ielts.speaking.learner.vocabulary.dto;

import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import java.time.Instant;
import java.util.UUID;

public record VocabNotebookResponse(
        UUID id,
        String name,
        boolean ai_suggested,
        String client_ref,
        Instant created_at,
        Instant updated_at
) {
}
