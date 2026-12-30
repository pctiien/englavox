package com.ielts.speaking.service;

import com.ielts.speaking.entity.Discount;
import com.ielts.speaking.entity.DiscountType;
import com.ielts.speaking.entity.SubscriptionPackage;
import com.ielts.speaking.repository.DiscountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class DiscountService {

    private final DiscountRepository repository;

    public DiscountService(DiscountRepository repository) {
        this.repository = repository;
    }

    public List<Map<String, Object>> list() {
        Instant now = Instant.now();
        return repository.findAllByOrderByCreatedAtDesc().stream().map(d -> toMap(d, now)).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> create(Map<String, Object> body) {
        Discount d = new Discount();
        apply(d, body);
        return toMap(repository.save(d), Instant.now());
    }

    @Transactional
    public Map<String, Object> update(UUID id, Map<String, Object> body) {
        Discount d = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found."));
        apply(d, body);
        return toMap(repository.save(d), Instant.now());
    }

    @Transactional
    public Map<String, Object> setEnabled(UUID id, boolean enabled) {
        Discount d = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found."));
        d.setEnabled(enabled);
        return toMap(repository.save(d), Instant.now());
    }

    @Transactional
    public void delete(UUID id) {
        if (!repository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Discount not found.");
        }
        repository.deleteById(id);
    }

    private void apply(Discount d, Map<String, Object> b) {
        if (b.containsKey("name")) d.setName(String.valueOf(b.get("name")).trim());
        if (d.getName() == null || d.getName().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Discount name is required.");
        }
        if (b.containsKey("discount_type")) {
            String t = String.valueOf(b.get("discount_type")).trim().toUpperCase();
            try {
                d.setDiscountType(DiscountType.valueOf(t));
            } catch (Exception e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discount_type must be PERCENT or AMOUNT.");
            }
        }
        if (d.getDiscountType() == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discount_type is required.");
        if (b.containsKey("discount_value")) {
            d.setDiscountValue(num(b.get("discount_value")));
        }
        if (d.getDiscountValue() == null || d.getDiscountValue() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "discount_value must be positive.");
        }
        if (d.getDiscountType() == DiscountType.PERCENT && d.getDiscountValue() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "PERCENT discount_value must be <= 100.");
        }
        if (b.containsKey("package_code")) {
            Object pc = b.get("package_code");
            if (pc == null || String.valueOf(pc).isBlank()) {
                d.setPackageCode(null);
            } else {
                SubscriptionPackage p = SubscriptionPackage.fromCode(String.valueOf(pc));
                if (p == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown package_code.");
                d.setPackageCode(p);
            }
        }
        if (b.containsKey("code")) {
            Object c = b.get("code");
            String v = c == null ? null : String.valueOf(c).trim().toUpperCase();
            d.setCode(v == null || v.isBlank() ? null : v);
        }
        if (b.containsKey("enabled")) d.setEnabled(Boolean.parseBoolean(String.valueOf(b.get("enabled"))));
        if (b.containsKey("starts_at")) d.setStartsAt(parseInstant(b.get("starts_at")));
        if (b.containsKey("ends_at")) d.setEndsAt(parseInstant(b.get("ends_at")));
        if (b.containsKey("max_uses")) {
            Object mu = b.get("max_uses");
            d.setMaxUses(mu == null || String.valueOf(mu).isBlank() ? null : num(mu).intValue());
        }
        if (d.getStartsAt() != null && d.getEndsAt() != null && d.getEndsAt().isBefore(d.getStartsAt())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ends_at must be after starts_at.");
        }
    }

    private static Long num(Object v) {
        if (v == null) return null;
        try {
            return Math.round(Double.parseDouble(String.valueOf(v)));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid numeric value: " + v);
        }
    }

    private static Instant parseInstant(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v).trim();
        if (s.isEmpty()) return null;
        try {
            return Instant.parse(s);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid ISO-8601 time: " + s);
        }
    }

    private static Map<String, Object> toMap(Discount d, Instant now) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId().toString());
        m.put("name", d.getName());
        m.put("discount_type", d.getDiscountType().name());
        m.put("discount_value", d.getDiscountValue());
        m.put("package_code", d.getPackageCode() == null ? null : d.getPackageCode().name());
        m.put("code", d.getCode());
        m.put("enabled", Boolean.TRUE.equals(d.getEnabled()));
        m.put("starts_at", d.getStartsAt() == null ? null : d.getStartsAt().toString());
        m.put("ends_at", d.getEndsAt() == null ? null : d.getEndsAt().toString());
        m.put("max_uses", d.getMaxUses());
        m.put("used_count", d.getUsedCount());
        m.put("active_now", d.isActiveAt(now));
        m.put("created_at", d.getCreatedAt() == null ? null : d.getCreatedAt().toString());
        return m;
    }
}
