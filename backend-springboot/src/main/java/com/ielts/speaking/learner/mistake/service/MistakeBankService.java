package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.dto.MistakeCounts;
import com.ielts.speaking.learner.mistake.dto.MistakeListResponse;
import com.ielts.speaking.learner.mistake.dto.MistakeResponse;
import com.ielts.speaking.learner.mistake.dto.UpdateMistakeStatusRequest;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MistakeBankService {

    private final MistakeRepository mistakeRepository;

    public MistakeBankService(MistakeRepository mistakeRepository) {
        this.mistakeRepository = mistakeRepository;
    }

    @Transactional(readOnly = true)
    public MistakeListResponse list(
            UUID userId,
            String typeFilter,
            String statusFilter,
            Instant from,
            Instant to
    ) {
        if (from != null && to != null && from.isAfter(to)) {
            throw badRequest("from must not be after to.");
        }
        MistakeType type = parseTypeFilter(typeFilter);
        MistakeStatus status = parseStatusFilter(statusFilter);
        List<Mistake> all = mistakeRepository.findByUserIdOrderByLastSeenAtDesc(userId);
        List<MistakeResponse> items = all.stream()
                .filter(mistake -> type == null || mistake.getType() == type)
                .filter(mistake -> status == null || mistake.getStatus() == status)
                .filter(mistake -> withinDateRange(mistake, from, to))
                .sorted(Comparator.comparing(Mistake::getLastSeenAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(MistakeBankService::toResponse)
                .toList();
        MistakeCounts counts = new MistakeCounts(
                all.size(),
                all.stream().filter(m -> m.getStatus() == MistakeStatus.OPEN).count(),
                all.stream().filter(m -> m.getStatus() == MistakeStatus.RESOLVED).count(),
                all.stream().filter(m -> m.getStatus() == MistakeStatus.IGNORED).count());
        return new MistakeListResponse(items, counts);
    }

    @Transactional
    public MistakeResponse updateStatus(UUID userId, UUID mistakeId, UpdateMistakeStatusRequest request) {
        if (request == null || request.status() == null || request.status().isBlank()) {
            throw badRequest("status is required.");
        }
        MistakeStatus target;
        try {
            target = MistakeStatus.valueOf(request.status().trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw badRequest("Unsupported mistake status.");
        }
        Mistake mistake = mistakeRepository.findByIdAndUserId(mistakeId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mistake not found."));
        if (mistake.getStatus() == target) return toResponse(mistake);

        Instant now = Instant.now();
        mistake.setStatus(target);
        if (target == MistakeStatus.OPEN) {
            mistake.setResolvedAt(null);
            mistake.setIgnoredAt(null);
        } else if (target == MistakeStatus.RESOLVED) {
            mistake.setResolvedAt(now);
            mistake.setIgnoredAt(null);
        } else {
            mistake.setIgnoredAt(now);
            mistake.setResolvedAt(null);
        }
        mistake.setUpdatedAt(now);
        return toResponse(mistakeRepository.save(mistake));
    }

    static MistakeResponse toResponse(Mistake mistake) {
        return new MistakeResponse(
                mistake.getId(),
                mistake.getType().name().toLowerCase(Locale.ROOT),
                mistake.getTitle(),
                mistake.getExplanation(),
                mistake.getStatus().name().toLowerCase(Locale.ROOT),
                mistake.getSourceSubmissionId(),
                mistake.getSourceQuestion(),
                mistake.getSourcePart(),
                mistake.getEvidence() == null ? Map.of() : new LinkedHashMap<>(mistake.getEvidence()),
                mistake.getOccurrences() == null ? 1 : mistake.getOccurrences(),
                mistake.getFirstSeenAt(),
                mistake.getLastSeenAt(),
                mistake.getResolvedAt(),
                mistake.getIgnoredAt());
    }

    private static boolean withinDateRange(Mistake mistake, Instant from, Instant to) {
        Instant seen = mistake.getLastSeenAt();
        if (seen == null) return from == null && to == null;
        if (from != null && seen.isBefore(from)) return false;
        if (to != null && seen.isAfter(to)) return false;
        return true;
    }

    private static MistakeType parseTypeFilter(String raw) {
        if (raw == null || raw.isBlank() || "all".equalsIgnoreCase(raw.trim())) return null;
        try {
            return MistakeType.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw badRequest("Unsupported mistake type.");
        }
    }

    private static MistakeStatus parseStatusFilter(String raw) {
        if (raw == null || raw.isBlank()) return MistakeStatus.OPEN;
        if ("all".equalsIgnoreCase(raw.trim())) return null;
        try {
            return MistakeStatus.valueOf(raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw badRequest("Unsupported mistake status.");
        }
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
