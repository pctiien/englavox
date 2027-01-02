package com.ielts.speaking.learner.vocabulary.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "flashcard_reviews")
@Getter
@Setter
public class FlashcardReview {

    @Id
    @Column(name = "entry_id")
    private UUID entryId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "known", nullable = false)
    private Integer known = 0;

    @Column(name = "again", nullable = false)
    private Integer again = 0;

    @Column(name = "streak", nullable = false)
    private Integer streak = 0;

    @Column(name = "last_reviewed_at", nullable = false)
    private Instant lastReviewedAt;

    @Column(name = "due_at", nullable = false)
    private Instant dueAt;

    @Column(nullable = false, length = 20)
    private String scheduler = "FSRS-5";

    @Column(name = "difficulty")
    private Double difficulty;

    @Column(name = "stability")
    private Double stability;

    @Column(nullable = false)
    private Integer reps = 0;

    @Column(nullable = false)
    private Integer lapses = 0;

    @Column(name = "last_rating")
    private Integer lastRating;

    @Column(name = "elapsed_days")
    private Integer elapsedDays;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
