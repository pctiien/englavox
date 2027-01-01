package com.ielts.speaking.roleplay.service;

import com.ielts.speaking.billing.service.PlanQueueService;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;

/**
 * Separate daily quota for Live AI Roleplay. It uses the same daily quota row as
 * speaking submissions but a dedicated roleplay counter, so roleplay turns never
 * consume the 7/day speaking grading quota. Free (and trial) users get 2 turns per
 * Vietnam calendar day; an active Pro plan is unlimited.
 */
@Service
public class RoleplayQuotaService {

    public static final int FREE_DAILY_LIMIT = 2;
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final QuotaRepository quotaRepository;
    private final UserRepository userRepository;
    private final PlanQueueService planQueueService;

    public RoleplayQuotaService(
            QuotaRepository quotaRepository,
            UserRepository userRepository,
            PlanQueueService planQueueService
    ) {
        this.quotaRepository = quotaRepository;
        this.userRepository = userRepository;
        this.planQueueService = planQueueService;
    }

    /** Null dailyLimit/remainingToday means unlimited (Pro). */
    public record Quota(Integer dailyLimit, Integer remainingToday) {
    }

    /**
     * Atomically consume one roleplay turn before the AI call. Throws 402 when
     * the free daily limit is exhausted; Pro users bypass the counter.
     */
    @Transactional
    public Quota consume(UUID userId) {
        Instant now = Instant.now();
        planQueueService.refresh(userId, now);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (isProActive(user, now)) {
            return new Quota(null, null);
        }

        LocalDate today = LocalDate.now(VIETNAM_ZONE);
        quotaRepository.initDailyQuotaIfAbsent(userId, today);
        int updated = quotaRepository.consumeRoleplayQuota(userId, today, FREE_DAILY_LIMIT);
        if (updated == 0) {
            throw new ResponseStatusException(HttpStatus.PAYMENT_REQUIRED,
                    "You have used all free roleplay turns for today. Please upgrade to Pro for unlimited roleplay.");
        }

        int used = quotaRepository.findByUserIdAndUsageDate(userId, today)
                .map(q -> q.getRoleplayUsedCount() == null ? 0 : q.getRoleplayUsedCount())
                .orElse(0);
        return new Quota(FREE_DAILY_LIMIT, Math.max(0, FREE_DAILY_LIMIT - used));
    }

    /** Return one turn to today's counter when the AI provider fails after consume. */
    @Transactional
    public void refund(UUID userId) {
        quotaRepository.refundRoleplayQuota(userId, LocalDate.now(VIETNAM_ZONE));
    }

    private static boolean isProActive(User user, Instant now) {
        return user.getPlanType() != null
                && user.getPlanType().isPro()
                && user.getPlanExpiresAt() != null
                && user.getPlanExpiresAt().isAfter(now);
    }
}
