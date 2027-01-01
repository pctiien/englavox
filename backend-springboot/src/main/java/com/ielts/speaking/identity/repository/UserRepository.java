package com.ielts.speaking.identity.repository;

import com.ielts.speaking.identity.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByGoogleSubId(String googleSubId);

    Optional<User> findByEmail(String email);

    @Query("""
        SELECT COUNT(u) FROM User u
        WHERE (:fingerprint IS NOT NULL AND :fingerprint <> '' AND u.deviceFingerprint = :fingerprint)
           OR (:ip IS NOT NULL AND :ip <> '' AND u.signupIp = :ip)
        """)
    long countAccountsByDeviceOrIp(
            @Param("fingerprint") String fingerprint,
            @Param("ip") String ip
    );

    @Modifying
    @Query(value = """
        UPDATE users
        SET is_banned = :banned
        WHERE id = :userId
        """, nativeQuery = true)
    int setBanned(@Param("userId") UUID userId, @Param("banned") boolean banned);

    @Modifying
    @Query(value = """
        UPDATE users
        SET paid_credits = paid_credits + :credits
        WHERE id = :userId
        """, nativeQuery = true)
    int addPaidCredits(@Param("userId") UUID userId, @Param("credits") int credits);

    @Modifying
    @Query(value = """
        UPDATE users
        SET plan_type = 'PRO_MONTHLY',
            plan_expires_at = GREATEST(COALESCE(plan_expires_at, :now), :now) + INTERVAL '30 days'
        WHERE id = :userId
        """, nativeQuery = true)
    int extendProPlan(@Param("userId") UUID userId, @Param("now") Instant now);
}
