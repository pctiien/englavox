package com.ielts.speaking.billing.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "payment_orders")
@Getter
@Setter
public class PaymentOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "order_code", nullable = false, unique = true)
    private Long orderCode;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "package_code", nullable = false, length = 20)
    private String packageCode;

    @Column(name = "amount_vnd", nullable = false)
    private Long amountVnd;

    @Column(name = "discount_id")
    private UUID discountId;

    @Column(name = "discount_vnd", nullable = false)
    private Long discountVnd = 0L;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PaymentStatus status = PaymentStatus.PENDING;

    @Column(name = "gateway_tx_id", unique = true)
    private String gatewayTxId;

    @Column(name = "paid_at")
    private Instant paidAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** Package enum when the stored code is a current plan (legacy credit codes return null). */
    public SubscriptionPackage resolvePackage() {
        return packageCode == null ? null : SubscriptionPackage.fromCode(packageCode);
    }

    public void setPackageCode(SubscriptionPackage pkg) {
        this.packageCode = pkg == null ? null : pkg.name();
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }
}
