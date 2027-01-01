package com.ielts.speaking.learner.mock.dto;

import com.ielts.speaking.learner.mock.entity.MockSession;
import java.time.Instant;
import java.util.List;

public record MockSessionRequest(
        String client_ref,
        String mode,
        String status,
        List<MockQuestionDto> questions,
        List<MockAnswerDto> answers,
        Instant created_at
) {
}
