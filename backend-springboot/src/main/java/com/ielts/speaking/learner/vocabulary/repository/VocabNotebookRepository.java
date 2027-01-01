package com.ielts.speaking.learner.vocabulary.repository;

import com.ielts.speaking.learner.vocabulary.entity.VocabNotebook;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface VocabNotebookRepository extends JpaRepository<VocabNotebook, UUID> {

    List<VocabNotebook> findByUserIdOrderByCreatedAtAsc(UUID userId);

    Optional<VocabNotebook> findByIdAndUserId(UUID id, UUID userId);

    Optional<VocabNotebook> findByUserIdAndClientRef(UUID userId, String clientRef);
}
