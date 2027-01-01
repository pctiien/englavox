package com.ielts.speaking.account.service;

import com.ielts.speaking.billing.service.PlanQueueService;
import com.ielts.speaking.roleplay.service.RoleplayQuotaService;
import com.ielts.speaking.account.dto.AccountQuotaDto;
import com.ielts.speaking.account.dto.AccountResponse;
import com.ielts.speaking.billing.dto.ActivePlanDto;
import com.ielts.speaking.billing.dto.PlanQueueItemDto;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.billing.entity.UserPlanQueue;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

@Service
public class AccountService {

    public static final int FREE_DAILY_LIMIT = 7;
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
    public AccountResponse getAccount(UUID userId) {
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
        var quotaRow = quotaRepository.findByUserIdAndUsageDate(userId, today);
        int freeUsedToday = quotaRow
                .map(q -> q.getFreeUsedCount() == null ? 0 : q.getFreeUsedCount())
                .orElse(0);
        int roleplayUsedToday = quotaRow
                .map(q -> q.getRoleplayUsedCount() == null ? 0 : q.getRoleplayUsedCount())
                .orElse(0);
        Integer roleplayDailyLimit = proActive ? null : RoleplayQuotaService.FREE_DAILY_LIMIT;
        Integer roleplayRemainingToday = proActive
                ? null
                : Math.max(0, RoleplayQuotaService.FREE_DAILY_LIMIT - roleplayUsedToday);

        AccountQuotaDto quota = new AccountQuotaDto(
                today.toString(),
                freeUsedToday,
                FREE_DAILY_LIMIT,
                Math.max(0, FREE_DAILY_LIMIT - freeUsedToday),
                trialActive,
                proActive,
                proActive ? 185 : 65,
                roleplayDailyLimit,
                roleplayRemainingToday);

        List<PlanQueueItemDto> queue = planQueueService.queueView(userId);
        UserPlanQueue active = planQueueService.activeFor(userId);
        ActivePlanDto activePlan = active == null ? null : new ActivePlanDto(
                active.getPackageCode().name(),
                active.getPackageCode().getDisplayName(),
                active.getStartsAt().toString(),
                active.getEndsAt().toString());

        return new AccountResponse(
                user.getId().toString(),
                user.getEmail(),
                user.getRole().name(),
                user.getPlanType().name(),
                user.getPlanType().displayName(),
                user.getPlanExpiresAt() == null ? null : user.getPlanExpiresAt().toString(),
                user.getPaidCredits() == null ? 0 : user.getPaidCredits(),
                user.getTrialEndsAt() == null ? null : user.getTrialEndsAt().toString(),
                Boolean.TRUE.equals(user.getIsBanned()),
                quota,
                queue,
                activePlan);
    }
}
