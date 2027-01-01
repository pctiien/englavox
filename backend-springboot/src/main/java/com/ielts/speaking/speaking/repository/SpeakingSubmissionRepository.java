package com.ielts.speaking.speaking.repository;

import com.ielts.speaking.speaking.entity.SpeakingSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Repository
public interface SpeakingSubmissionRepository extends JpaRepository<SpeakingSubmission, UUID> {

    List<SpeakingSubmission> findByUserIdOrderByCreatedAtDesc(UUID userId);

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
