package com.ielts.speaking.quota.repository;

import com.ielts.speaking.quota.entity.DailyUsageQuota;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface QuotaRepository extends JpaRepository<DailyUsageQuota, Long> {

    Optional<DailyUsageQuota> findByUserIdAndUsageDate(UUID userId, LocalDate usageDate);

    @Modifying
    @Query(value = """
        INSERT INTO daily_usage_quotas (user_id, usage_date, free_used_count, free_seconds_used)
        VALUES (:userId, :usageDate, 0, 0)
        ON CONFLICT (user_id, usage_date) DO NOTHING
        """, nativeQuery = true)
    void initDailyQuotaIfAbsent(@Param("userId") UUID userId, @Param("usageDate") LocalDate usageDate);

    @Modifying
    @Query(value = """
        UPDATE daily_usage_quotas
        SET free_used_count = free_used_count + 1,
            free_seconds_used = free_seconds_used + :durationSeconds
        WHERE user_id = :userId
          AND usage_date = :usageDate
          AND free_used_count < :maxDailyFree
        """, nativeQuery = true)
    int consumeDailyFreeQuota(
            @Param("userId") UUID userId,
            @Param("usageDate") LocalDate usageDate,
            @Param("durationSeconds") int durationSeconds,
            @Param("maxDailyFree") int maxDailyFree
    );

    @Modifying
    @Query(value = """
        UPDATE users
        SET paid_credits = paid_credits - 1
        WHERE id = :userId AND paid_credits > 0
        """, nativeQuery = true)
    int consumePaidCredit(@Param("userId") UUID userId);

    @Modifying
    @Query(value = """
        UPDATE daily_usage_quotas
        SET free_used_count = GREATEST(0, free_used_count - 1),
            free_seconds_used = GREATEST(0, free_seconds_used - :durationSeconds)
        WHERE user_id = :userId AND usage_date = :usageDate
        """, nativeQuery = true)
    void refundDailyFreeQuota(
            @Param("userId") UUID userId,
            @Param("usageDate") LocalDate usageDate,
            @Param("durationSeconds") int durationSeconds
    );

    @Modifying
    @Query(value = """
        UPDATE daily_usage_quotas
        SET roleplay_used_count = roleplay_used_count + 1
        WHERE user_id = :userId
          AND usage_date = :usageDate
          AND roleplay_used_count < :maxDaily
        """, nativeQuery = true)
    int consumeRoleplayQuota(
            @Param("userId") UUID userId,
            @Param("usageDate") LocalDate usageDate,
            @Param("maxDaily") int maxDaily
    );

    @Modifying
    @Query(value = """
        UPDATE daily_usage_quotas
        SET roleplay_used_count = GREATEST(0, roleplay_used_count - 1)
        WHERE user_id = :userId
          AND usage_date = :usageDate
        """, nativeQuery = true)
    void refundRoleplayQuota(
            @Param("userId") UUID userId,
            @Param("usageDate") LocalDate usageDate
    );

    @Modifying
    @Query(value = """
        UPDATE users
        SET paid_credits = paid_credits + 1
        WHERE id = :userId
        """, nativeQuery = true)
    int refundPaidCredit(@Param("userId") UUID userId);
}
