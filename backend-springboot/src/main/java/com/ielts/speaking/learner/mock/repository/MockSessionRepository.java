package com.ielts.speaking.learner.mock.repository;

import com.ielts.speaking.learner.mock.entity.MockSession;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface MockSessionRepository extends JpaRepository<MockSession, UUID> {

    List<MockSession> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<MockSession> findByIdAndUserId(UUID id, UUID userId);

    Optional<MockSession> findByUserIdAndClientRef(UUID userId, String clientRef);
}
