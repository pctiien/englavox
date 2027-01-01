package com.ielts.speaking.learner.profile.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "learner_profiles")
@Getter
@Setter
public class LearnerProfile {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "target_band", precision = 2, scale = 1)
    private BigDecimal targetBand;

    @Column(name = "exam_date")
    private LocalDate examDate;

    @Column(name = "daily_minutes", nullable = false)
    private Integer dailyMinutes = 10;

    @Column(name = "timezone", nullable = false, length = 64)
    private String timezone = "Asia/Ho_Chi_Minh";

    @Column(name = "onboarding_status", nullable = false, length = 32)
    private String onboardingStatus = "NOT_STARTED";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
