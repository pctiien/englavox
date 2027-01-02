package com.ielts.speaking.learner.events.repository;

import com.ielts.speaking.learner.events.entity.LearningEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface LearningEventRepository extends JpaRepository<LearningEvent, Long> {

    @Query(value = """
        SELECT properties::text
        FROM learning_events
        WHERE event_name = 'retry_started'
          AND properties->>'retry_attempt_id' = :attemptId
        ORDER BY received_at DESC
        LIMIT 1
        """, nativeQuery = true)
    String findRetryStartedProperties(@Param("attemptId") String attemptId);

    @Query(value = """
        SELECT EXISTS (
            SELECT 1
            FROM learning_events
            WHERE event_name = 'retry_completed'
              AND properties->>'retry_attempt_id' = :attemptId
        )
        """, nativeQuery = true)
    boolean existsRetryCompleted(@Param("attemptId") String attemptId);
}
