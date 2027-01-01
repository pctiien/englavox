package com.ielts.speaking.learner.roleplay.repository;

import com.ielts.speaking.learner.roleplay.entity.RoleplayMessage;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RoleplayMessageRepository extends JpaRepository<RoleplayMessage, Long> {

    List<RoleplayMessage> findBySessionIdOrderBySeqAsc(UUID sessionId);
}
