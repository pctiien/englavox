package com.ielts.speaking.learner.vocabulary.dto;

import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import java.time.Instant;
import java.util.UUID;

public record VocabEntryResponse(
        UUID id,
        UUID notebook_id,
        String phrase,
        String meaning,
        String ipa,
        String source,
        String question,
        String client_ref,
        Instant created_at,
        Instant updated_at
) {
}
