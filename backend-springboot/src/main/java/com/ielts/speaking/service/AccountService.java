package com.ielts.speaking.service;

import com.ielts.speaking.entity.PlanType;
import com.ielts.speaking.entity.User;
import com.ielts.speaking.entity.UserPlanQueue;
import com.ielts.speaking.repository.QuotaRepository;
import com.ielts.speaking.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AccountService {

    public static final int FREE_DAILY_LIMIT = 3;
    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final UserRepository userRepository;
    private final QuotaRepository quotaRepository;
    private final PlanQueueService planQueueService;

    public AccountService(UserRepository userRepository, QuotaRepository quotaRepository, PlanQueueService planQueueService) {
        this.userRepository = userRepository;
        this.quotaRepository = quotaRepository;
        this.planQueueService = planQueueService;
    }

    @Transactional
    public Map<String, Object> getAccount(UUID userId) {
        Instant now = Instant.now();
        // Lazily advance the queue so an expired plan hands over to the next queued plan.
        planQueueService.refresh(userId, now);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

        boolean proActive = user.getPlanType() != null && user.getPlanType().isPro()
                && user.getPlanExpiresAt() != null
                && user.getPlanExpiresAt().isAfter(now);
        boolean trialActive = user.getTrialEndsAt() != null
                && user.getTrialEndsAt().isAfter(now);

        LocalDate today = LocalDate.now(VIETNAM_ZONE);
        int freeUsedToday = quotaRepository.findByUserIdAndUsageDate(userId, today)
                .map(q -> q.getFreeUsedCount() == null ? 0 : q.getFreeUsedCount())
                .orElse(0);

        Map<String, Object> quota = new LinkedHashMap<>();
        quota.put("date", today.toString());
        quota.put("free_used_today", freeUsedToday);
        quota.put("free_daily_limit", FREE_DAILY_LIMIT);
        quota.put("free_remaining_today", Math.max(0, FREE_DAILY_LIMIT - freeUsedToday));
        quota.put("trial_active", trialActive);
        quota.put("pro_active", proActive);
        quota.put("max_duration_seconds", proActive ? 185 : 65);

        Map<String, Object> account = new LinkedHashMap<>();
        account.put("id", user.getId().toString());
        account.put("email", user.getEmail());
        account.put("role", user.getRole().name());
        account.put("plan_type", user.getPlanType().name());
        account.put("plan_name", user.getPlanType().displayName());
        account.put("plan_expires_at", user.getPlanExpiresAt() == null ? null : user.getPlanExpiresAt().toString());
        account.put("paid_credits", user.getPaidCredits() == null ? 0 : user.getPaidCredits());
        account.put("trial_ends_at", user.getTrialEndsAt() == null ? null : user.getTrialEndsAt().toString());
        account.put("is_banned", Boolean.TRUE.equals(user.getIsBanned()));
        account.put("quota", quota);
        account.put("plan_queue", planQueueService.queueView(userId));
        account.put("active_plan", activePlanView(userId));
        return account;
    }

    private Map<String, Object> activePlanView(UUID userId) {
        UserPlanQueue active = planQueueService.activeFor(userId);
        if (active == null) {
            return null;
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("package_code", active.getPackageCode().name());
        m.put("display_name", active.getPackageCode().getDisplayName());
        m.put("starts_at", active.getStartsAt().toString());
        m.put("ends_at", active.getEndsAt().toString());
        return m;
    }
}
