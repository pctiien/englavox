package com.ielts.speaking.learner.mistake.entity;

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
@Table(name = "learner_mistake_occurrences")
@Getter
@Setter
public class MistakeOccurrence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mistake_id", nullable = false)
    private UUID mistakeId;

    @Column(name = "submission_id", nullable = false)
    private UUID submissionId;

    @Column(name = "seen_at", nullable = false)
    private Instant seenAt;
}
