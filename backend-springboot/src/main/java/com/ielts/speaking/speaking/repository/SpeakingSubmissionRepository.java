package com.ielts.speaking.speaking.repository;

import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SpeakingSubmissionRepository extends JpaRepository<SpeakingSubmission, UUID> {

    List<SpeakingSubmission> findByUserIdOrderByCreatedAtDesc(UUID userId);

    Optional<SpeakingSubmission> findByIdAndUserId(UUID id, UUID userId);

    @Query(value = """
        SELECT s.id
        FROM speaking_submissions s
        WHERE s.user_id = :userId
          AND s.status = 'COMPLETED'
          AND s.result_json IS NOT NULL
          AND NOT EXISTS (
              SELECT 1 FROM learner_mistake_ingestions i WHERE i.submission_id = s.id
          )
        ORDER BY s.created_at DESC
        LIMIT :limit
        """, nativeQuery = true)
    List<UUID> findCompletedIdsWithoutMistakeIngestion(
            @Param("userId") UUID userId,
            @Param("limit") int limit
    );

    @Modifying
    @Query(value = """
        UPDATE speaking_submissions
        SET status = 'FAILED',
            is_refunded = TRUE
        WHERE id = :submissionId
          AND is_refunded = FALSE
        """, nativeQuery = true)
    int markFailedAndLockRefund(@Param("submissionId") UUID submissionId);

    @Modifying
    @Query(value = """
        UPDATE speaking_submissions
        SET status = :status
        WHERE id = :submissionId
        """, nativeQuery = true)
    int updateStatus(@Param("submissionId") UUID submissionId, @Param("status") String status);

    @Modifying
    @Query(value = """
        UPDATE speaking_submissions
        SET status = 'COMPLETED',
            overall_band = :overallBand,
            result_json = CAST(:resultJson AS jsonb)
        WHERE id = :submissionId
        """, nativeQuery = true)
    int markCompleted(
            @Param("submissionId") UUID submissionId,
            @Param("overallBand") BigDecimal overallBand,
            @Param("resultJson") String resultJson
    );
}
