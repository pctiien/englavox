package com.ielts.speaking.billing.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/**
 * Configurable discount campaign. Admin-managed; enforced server-side when
 * an order is created.
 */
@Entity
@Table(name = "discounts")
@Getter
@Setter
public class Discount {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(name = "discount_type", nullable = false, length = 20)
    private DiscountType discountType;

    /** Percent (1..100) when PERCENT, or amount in VND when AMOUNT. */
    @Column(name = "discount_value", nullable = false)
    private Long discountValue;

    @Enumerated(EnumType.STRING)
    @Column(name = "package_code", length = 20)
    private SubscriptionPackage packageCode;

    @Column(length = 64)
    private String code;

    @Column(nullable = false)
    private Boolean enabled = true;

    @Column(name = "starts_at")
    private Instant startsAt;

    @Column(name = "ends_at")
    private Instant endsAt;

    @Column(name = "max_uses")
    private Integer maxUses;

    @Column(name = "used_count", nullable = false)
    private Integer usedCount = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public boolean isActiveAt(Instant now) {
        if (!Boolean.TRUE.equals(enabled)) return false;
        if (startsAt != null && now.isBefore(startsAt)) return false;
        if (endsAt != null && !now.isBefore(endsAt)) return false;
        if (maxUses != null && usedCount != null && usedCount >= maxUses) return false;
        return true;
    }
}
