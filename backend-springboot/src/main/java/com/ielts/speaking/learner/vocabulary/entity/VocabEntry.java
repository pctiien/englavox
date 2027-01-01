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
@Table(name = "vocab_entries")
@Getter
@Setter
public class VocabEntry {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "notebook_id", nullable = false)
    private UUID notebookId;

    @Column(name = "client_ref", length = 128)
    private String clientRef;

    @Column(name = "phrase", nullable = false, columnDefinition = "TEXT")
    private String phrase;

    @Column(name = "meaning", columnDefinition = "TEXT")
    private String meaning;

    @Column(name = "ipa", columnDefinition = "TEXT")
    private String ipa;

    @Column(name = "source", nullable = false, length = 20)
    private String source = "manual";

    @Column(name = "question", columnDefinition = "TEXT")
    private String question;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
