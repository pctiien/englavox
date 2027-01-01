package com.ielts.speaking.learner.vocabulary.dto;

import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import java.util.UUID;

public record CreateVocabEntryRequest(
        UUID notebook_id,
        String phrase,
        String meaning,
        String ipa,
        String source,
        String question,
        UUID id
) {
    /** Backward-compatible constructor for callers that let the server allocate the id. */
    public CreateVocabEntryRequest(
            UUID notebook_id, String phrase, String meaning, String ipa, String source, String question
    ) {
        this(notebook_id, phrase, meaning, ipa, source, question, null);
    }
}
