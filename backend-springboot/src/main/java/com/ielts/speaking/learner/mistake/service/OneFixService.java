package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.dto.OneFixResponse;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeOccurrence;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeOccurrenceRepository;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OneFixService {

    private final MistakeOccurrenceRepository occurrenceRepository;
    private final MistakeRepository mistakeRepository;

    /** Ranking order documented in H2_MOCKUP_NOTES section 6.1 and frozen for deterministic output. */
    private static final Comparator<Mistake> RANKING = Comparator
            .comparingInt(OneFixService::occurrences).reversed()
            .thenComparing(Comparator.comparingInt(OneFixService::severity).reversed())
            .thenComparing(OneFixService::score, Comparator.nullsLast(Comparator.naturalOrder()))
            .thenComparing(Mistake::getLastSeenAt, Comparator.nullsLast(Comparator.reverseOrder()))
            .thenComparing(Mistake::getNormalizedKey, Comparator.nullsLast(Comparator.naturalOrder()));

    public OneFixService(
            MistakeOccurrenceRepository occurrenceRepository,
            MistakeRepository mistakeRepository
    ) {
        this.occurrenceRepository = occurrenceRepository;
        this.mistakeRepository = mistakeRepository;
    }

    @Transactional(readOnly = true)
    public OneFixResponse recommend(UUID userId, UUID sourceJobId) {
        if (userId == null || sourceJobId == null) {
            throw new IllegalArgumentException("userId and sourceJobId are required.");
        }
        List<MistakeOccurrence> occurrences = occurrenceRepository.findBySubmissionId(sourceJobId);
        Set<UUID> mistakeIds = occurrences.stream()
                .map(MistakeOccurrence::getMistakeId)
                .collect(Collectors.toSet());
        if (mistakeIds.isEmpty()) return noFix(sourceJobId);

        Mistake selected = mistakeRepository.findAllById(mistakeIds).stream()
                .filter(mistake -> userId.equals(mistake.getUserId()))
                .filter(mistake -> mistake.getStatus() == MistakeStatus.OPEN)
                .sorted(RANKING)
                .findFirst()
                .orElse(null);
        if (selected == null) return noFix(sourceJobId);

        return new OneFixResponse(
                sourceJobId,
                true,
                selected.getId(),
                selected.getType().name().toLowerCase(java.util.Locale.ROOT),
                selected.getTitle(),
                why(selected),
                occurrences(selected),
                selected.getEvidence() == null ? Map.of() : new LinkedHashMap<>(selected.getEvidence()),
                selected.getSourceQuestion(),
                selected.getSourcePart());
    }

    private static OneFixResponse noFix(UUID sourceJobId) {
        return new OneFixResponse(sourceJobId, false, null, null, null, null, 0, Map.of(), null, null);
    }

    private static int occurrences(Mistake mistake) {
        return mistake.getOccurrences() == null ? 1 : mistake.getOccurrences();
    }

    private static int severity(Mistake mistake) {
        if (mistake.getType() == MistakeType.PRONUNCIATION) {
            return evidence(mistake).get("priority") instanceof Boolean priority && priority ? 4 : 3;
        }
        if (mistake.getType() == MistakeType.GRAMMAR) return 2;
        return 1;
    }

    private static Double score(Mistake mistake) {
        if (mistake.getType() != MistakeType.PRONUNCIATION) return null;
        Object raw = evidence(mistake).get("score");
        if (raw instanceof Number number) return number.doubleValue();
        if (raw instanceof String text) {
            try {
                return Double.parseDouble(text);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private static Map<?, ?> evidence(Mistake mistake) {
        return mistake.getEvidence() == null ? Map.of() : mistake.getEvidence();
    }

    private static String why(Mistake mistake) {
        int occurrences = occurrences(mistake);
        Map<?, ?> evidence = evidence(mistake);
        String base;
        String recurrence = occurrences > 1
                ? " Lỗi này đã lặp lại ở " + occurrences + " lần luyện."
                : "";
        if (mistake.getType() == MistakeType.PRONUNCIATION) {
            String word = text(evidence.get("word"));
            String score = scoreText(evidence.get("score"));
            String subject = word == null ? "Từ này" : "Từ “" + shorten(word, 60) + "”";
            base = score == null
                    ? subject + " đang được ưu tiên luyện phát âm."
                    : subject + " bị chấm " + score + "/100 về phát âm.";
            return base + recurrence + " Sửa âm này giúp câu trả lời rõ hơn.";
        }
        if (mistake.getType() == MistakeType.GRAMMAR) {
            String original = text(evidence.get("original_sentence"));
            String corrected = text(evidence.get("corrected_sentence"));
            if (original != null && corrected != null) {
                base = "Câu “" + shorten(original, 90) + "” cần được nói đúng là “"
                        + shorten(corrected, 90) + "”.";
            } else {
                base = "Có một lỗi ngữ pháp cần sửa trong câu trả lời này.";
            }
            return base + recurrence + " Sửa câu này giúp ngữ pháp rõ hơn.";
        }
        String original = text(evidence.get("original"));
        String suggested = text(evidence.get("suggested"));
        if (original != null && suggested != null) {
            base = "Cụm “" + shorten(original, 60) + "” có thể nói tự nhiên hơn bằng “"
                    + shorten(suggested, 80) + "”.";
        } else {
            base = "Có một cách diễn đạt tự nhiên hơn cho câu trả lời này.";
        }
        return base + recurrence + " Dùng cách nói này giúp câu trả lời tự nhiên hơn.";
    }

    private static String text(Object value) {
        if (!(value instanceof String string)) return null;
        String trimmed = string.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String scoreText(Object value) {
        Double score = null;
        if (value instanceof Number number) score = number.doubleValue();
        else if (value instanceof String text) {
            try {
                score = Double.parseDouble(text);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        if (score == null) return null;
        return score == Math.rint(score) ? String.valueOf(score.intValue()) : String.valueOf(score);
    }

    private static String shorten(String value, int max) {
        String trimmed = value.trim();
        return trimmed.length() <= max ? trimmed : trimmed.substring(0, max - 1).trim() + "…";
    }
}
