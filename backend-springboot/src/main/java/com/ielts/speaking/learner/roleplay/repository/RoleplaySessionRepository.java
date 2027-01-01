package com.ielts.speaking.learner.roleplay.repository;

import com.ielts.speaking.learner.roleplay.entity.RoleplaySession;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RoleplaySessionRepository extends JpaRepository<RoleplaySession, UUID> {

    List<RoleplaySession> findByUserIdOrderByStartedAtDesc(UUID userId);

    List<RoleplaySession> findByUserIdAndEndedAtIsNullOrderByStartedAtDesc(UUID userId);

    Optional<RoleplaySession> findByIdAndUserId(UUID id, UUID userId);
}
