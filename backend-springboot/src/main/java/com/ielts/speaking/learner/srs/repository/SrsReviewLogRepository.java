package com.ielts.speaking.learner.srs.repository;

import com.ielts.speaking.learner.srs.entity.SrsReviewLog;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface SrsReviewLogRepository extends JpaRepository<SrsReviewLog, Long> {

    List<SrsReviewLog> findByUserIdOrderByReviewedAtDesc(UUID userId);
}
