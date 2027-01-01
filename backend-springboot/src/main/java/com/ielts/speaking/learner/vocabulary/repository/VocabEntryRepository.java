package com.ielts.speaking.learner.vocabulary.repository;

import com.ielts.speaking.learner.vocabulary.entity.VocabEntry;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface VocabEntryRepository extends JpaRepository<VocabEntry, UUID> {

    List<VocabEntry> findByUserIdOrderByCreatedAtAsc(UUID userId);

    Optional<VocabEntry> findByIdAndUserId(UUID id, UUID userId);

    Optional<VocabEntry> findByUserIdAndClientRef(UUID userId, String clientRef);
}
