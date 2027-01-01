package com.ielts.speaking.learner.vocabulary.dto;

import com.ielts.speaking.learner.vocabulary.entity.FlashcardReview;
import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import java.util.List;

public record VocabularyStateResponse(
        List<VocabNotebookResponse> notebooks,
        List<VocabEntryResponse> entries,
        List<FlashcardReviewResponse> reviews
) {
}
