package com.ielts.speaking.learner.mistake.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "learner_mistakes")
@Getter
@Setter
public class Mistake {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MistakeType type;

    @Column(name = "normalized_key", nullable = false, length = 128)
    private String normalizedKey;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String explanation;

    @Column(name = "source_submission_id", nullable = false)
    private UUID sourceSubmissionId;

    @Column(name = "source_question", nullable = false, columnDefinition = "TEXT")
    private String sourceQuestion;

    @Column(name = "source_part", nullable = false, length = 10)
    private String sourcePart;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> evidence = new LinkedHashMap<>();

    @Column(nullable = false)
    private Integer occurrences = 1;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MistakeStatus status = MistakeStatus.OPEN;

    @Column(name = "first_seen_at", nullable = false)
    private Instant firstSeenAt;

    @Column(name = "last_seen_at", nullable = false)
    private Instant lastSeenAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "ignored_at")
    private Instant ignoredAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
