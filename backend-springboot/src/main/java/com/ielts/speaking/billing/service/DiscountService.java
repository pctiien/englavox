package com.ielts.speaking.billing.service;

import com.ielts.speaking.billing.dto.DiscountRequest;
import com.ielts.speaking.billing.dto.DiscountResponse;
import com.ielts.speaking.billing.entity.Discount;
import com.ielts.speaking.billing.entity.DiscountType;
import com.ielts.speaking.billing.entity.SubscriptionPackage;
import com.ielts.speaking.billing.repository.DiscountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DiscountService {

    private final DiscountRepository repository;

    public DiscountService(DiscountRepository repository) {
        this.repository = repository;
    }

    public List<DiscountResponse> list() {
        Instant now = Instant.now();
        return repository.findAllByOrderByCreatedAtDesc().stream().map(d -> toResponse(d, now)).collect(Collectors.toList());
    }

    @Transactional
    public DiscountResponse create(DiscountRequest req) {
        Discount d = new Discount();
        apply(d, req, true);
        return toResponse(repository.save(d), Instant.now());
    }

    @Transactional
    public DiscountResponse update(UUID id, DiscountRequest req) {
        Discount d = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found."));
        apply(d, req, false);
        return toResponse(repository.save(d), Instant.now());
    }

    @Transactional
    public DiscountResponse setEnabled(UUID id, boolean enabled) {
        Discount d = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found."));
        d.setEnabled(enabled);
        return toResponse(repository.save(d), Instant.now());
    }

    @Transactional
    public void delete(UUID id) {
        if (!repository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found.");
        }
        repository.deleteById(id);
    }

    /**
     * Copy the request onto the entity. On update null means "keep existing"
     * (the field was omitted); use empty strings to clear optional text fields.
     */
    private void apply(Discount d, DiscountRequest req, boolean creating) {
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Discount body is required.");
        }
        if (req.name() != null) d.setName(req.name().trim());
        if (d.getName() == null || d.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Discount name is required.");
        }
        if (req.discount_type() != null) {
            String t = req.discount_type().trim().toUpperCase();
            try {
                d.setDiscountType(DiscountType.valueOf(t));
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discount_type must be PERCENT or AMOUNT.");
            }
        }
        if (d.getDiscountType() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discount_type is required.");
        if (req.discount_value() != null) d.setDiscountValue(req.discount_value());
        if (d.getDiscountValue() == null || d.getDiscountValue() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discount_value must be positive.");
        }
        if (d.getDiscountType() == DiscountType.PERCENT && d.getDiscountValue() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "PERCENT discount_value must be <= 100.");
        }
        if (req.package_code() != null) {
            String pc = req.package_code().trim();
            if (pc.isEmpty()) {
                d.setPackageCode(null);
            } else {
                SubscriptionPackage p = SubscriptionPackage.fromCode(pc);
                if (p == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown package_code.");
                d.setPackageCode(p);
            }
        }
        if (req.code() != null) {
            String v = req.code().trim().toUpperCase();
            d.setCode(v.isEmpty() ? null : v);
        }
        if (req.enabled() != null) d.setEnabled(req.enabled());
        if (req.starts_at() != null) d.setStartsAt(parseInstant(req.starts_at()));
        if (req.ends_at() != null) d.setEndsAt(parseInstant(req.ends_at()));
        if (req.max_uses() != null) d.setMaxUses(req.max_uses() > 0 ? req.max_uses() : null);
        if (d.getStartsAt() != null && d.getEndsAt() != null && d.getEndsAt().isBefore(d.getStartsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ends_at must be after starts_at.");
        }
    }

    private static Instant parseInstant(String v) {
        String s = v == null ? "" : v.trim();
        if (s.isEmpty()) return null;
        try {
            return Instant.parse(s);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ISO-8601 time: " + s);
        }
    }

    private static DiscountResponse toResponse(Discount d, Instant now) {
        return new DiscountResponse(
                d.getId().toString(),
                d.getName(),
                d.getDiscountType().name(),
                d.getDiscountValue(),
                d.getPackageCode() == null ? null : d.getPackageCode().name(),
                d.getCode(),
                Boolean.TRUE.equals(d.getEnabled()),
                d.getStartsAt() == null ? null : d.getStartsAt().toString(),
                d.getEndsAt() == null ? null : d.getEndsAt().toString(),
                d.getMaxUses(),
                d.getUsedCount(),
                d.isActiveAt(now),
                d.getCreatedAt() == null ? null : d.getCreatedAt().toString());
    }
}
