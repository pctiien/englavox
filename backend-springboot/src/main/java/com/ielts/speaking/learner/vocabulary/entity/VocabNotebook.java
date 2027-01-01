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
@Table(name = "vocab_notebooks")
@Getter
@Setter
public class VocabNotebook {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "client_ref", length = 128)
    private String clientRef;

    @Column(name = "name", nullable = false, length = 255)
    private String name;

    @Column(name = "ai_suggested", nullable = false)
    private Boolean aiSuggested = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
