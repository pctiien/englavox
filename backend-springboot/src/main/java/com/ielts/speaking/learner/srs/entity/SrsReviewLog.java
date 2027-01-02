package com.ielts.speaking.learner.srs.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "srs_review_logs")
@Getter
@Setter
public class SrsReviewLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "card_type", nullable = false, length = 20)
    private String cardType;

    @Column(name = "card_id", nullable = false)
    private UUID cardId;

    @Column(nullable = false, length = 20)
    private String scheduler;

    @Column(nullable = false)
    private Integer rating;

    @Column(name = "elapsed_days", nullable = false)
    private Integer elapsedDays;

    @Column(name = "previous_difficulty")
    private Double previousDifficulty;

    @Column(name = "previous_stability")
    private Double previousStability;

    @Column(nullable = false)
    private Double difficulty;

    @Column(nullable = false)
    private Double stability;

    @Column(name = "next_interval_days", nullable = false)
    private Integer nextIntervalDays;

    @Column(name = "reviewed_at", nullable = false)
    private Instant reviewedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
}
