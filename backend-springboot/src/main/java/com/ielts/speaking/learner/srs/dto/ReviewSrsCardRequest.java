package com.ielts.speaking.learner.srs.dto;

import java.util.UUID;

public record ReviewSrsCardRequest(
        String card_type,
        UUID card_id,
        Integer rating
) {
}
