package com.ielts.speaking.learner.mistake.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;

/** Marker that a completed result has been normalized, even when it yielded no mistakes. */
@Entity
@Table(name = "learner_mistake_ingestions")
@Getter
@Setter
public class MistakeIngestion {

    @Id
    @Column(name = "submission_id")
    private UUID submissionId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "ingested_at", nullable = false)
    private Instant ingestedAt;
}
