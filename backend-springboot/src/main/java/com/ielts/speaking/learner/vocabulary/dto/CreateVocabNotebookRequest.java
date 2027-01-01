package com.ielts.speaking.learner.vocabulary.dto;

import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import java.util.UUID;

public record CreateVocabNotebookRequest(
        String name,
        Boolean ai_suggested,
        UUID id
) {
    /** Backward-compatible constructor for callers that let the server allocate the id. */
    public CreateVocabNotebookRequest(String name, Boolean ai_suggested) {
        this(name, ai_suggested, null);
    }
}
