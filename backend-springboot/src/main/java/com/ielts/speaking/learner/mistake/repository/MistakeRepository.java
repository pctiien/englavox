package com.ielts.speaking.learner.mistake.repository;

import com.ielts.speaking.learner.mistake.entity.Mistake;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MistakeRepository extends JpaRepository<Mistake, UUID> {

    Optional<Mistake> findByUserIdAndNormalizedKey(UUID userId, String normalizedKey);

    Optional<Mistake> findByIdAndUserId(UUID id, UUID userId);

    List<Mistake> findByUserIdOrderByLastSeenAtDesc(UUID userId);

    List<Mistake> findByUserIdAndSourceSubmissionId(UUID userId, UUID sourceSubmissionId);
}
