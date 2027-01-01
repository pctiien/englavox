package com.ielts.speaking.learner.mock.dto;

import com.ielts.speaking.learner.mock.entity.MockSession;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MockSessionResponse(
        UUID id,
        String client_ref,
        String mode,
        String status,
        List<MockQuestionDto> questions,
        List<MockAnswerDto> answers,
        Instant created_at,
        Instant updated_at
) {
}
