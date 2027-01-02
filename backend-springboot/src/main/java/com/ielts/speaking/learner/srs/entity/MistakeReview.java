package com.ielts.speaking.learner.srs.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "mistake_reviews")
@Getter
@Setter
public class MistakeReview {

    @Id
    @Column(name = "mistake_id")
    private UUID mistakeId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, length = 20)
    private String scheduler = "FSRS-5";

    @Column(nullable = false)
    private Double difficulty;

    @Column(nullable = false)
    private Double stability;

    @Column(nullable = false)
    private Integer reps = 0;

    @Column(nullable = false)
    private Integer lapses = 0;

    @Column(name = "last_rating", nullable = false)
    private Integer lastRating;

    @Column(name = "last_reviewed_at", nullable = false)
    private Instant lastReviewedAt;

    @Column(name = "due_at", nullable = false)
    private Instant dueAt;

    @Column(name = "elapsed_days", nullable = false)
    private Integer elapsedDays = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
