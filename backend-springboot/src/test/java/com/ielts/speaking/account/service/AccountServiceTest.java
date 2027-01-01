package com.ielts.speaking.account.service;

import com.ielts.speaking.billing.service.PlanQueueService;
import com.ielts.speaking.account.dto.AccountResponse;
import com.ielts.speaking.quota.entity.DailyUsageQuota;
import com.ielts.speaking.identity.entity.PlanType;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

class AccountServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");

    private UserRepository userRepository;
    private QuotaRepository quotaRepository;
    private PlanQueueService planQueueService;
    private AccountService service;

    @BeforeEach
    void setUp() {
        userRepository = Mockito.mock(UserRepository.class);
        quotaRepository = Mockito.mock(QuotaRepository.class);
        planQueueService = Mockito.mock(PlanQueueService.class);
        service = new AccountService(userRepository, quotaRepository, planQueueService);
    }

    private static User user(PlanType planType, Instant planExpiresAt) {
        User user = new User();
        user.setId(USER_ID);
        user.setEmail("free@test.ielts");
        user.setPlanType(planType);
        user.setPlanExpiresAt(planExpiresAt);
        user.setTrialEndsAt(Instant.now().plus(1, ChronoUnit.DAYS));
        user.setPaidCredits(0);
        return user;
    }

    @Test
    void freeAccountExposesRoleplayDailyLimitAndUsedCounter() {
        when(planQueueService.refresh(eq(USER_ID), any(Instant.class))).thenReturn(null);
        when(planQueueService.queueView(USER_ID)).thenReturn(List.of());
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user(PlanType.FREE, null)));
        DailyUsageQuota row = new DailyUsageQuota();
        row.setFreeUsedCount(3);
        row.setRoleplayUsedCount(1);
        when(quotaRepository.findByUserIdAndUsageDate(eq(USER_ID), any(LocalDate.class)))
                .thenReturn(Optional.of(row));

        AccountResponse response = service.getAccount(USER_ID);

        assertEquals(2, response.quota().roleplay_daily_limit());
        assertEquals(1, response.quota().roleplay_remaining_today());
        assertEquals(3, response.quota().free_used_today());
        assertEquals(4, response.quota().free_remaining_today());
    }

    @Test
    void activeProAccountReportsUnlimitedRoleplay() {
        when(planQueueService.refresh(eq(USER_ID), any(Instant.class))).thenReturn(null);
        when(planQueueService.queueView(USER_ID)).thenReturn(List.of());
        when(userRepository.findById(USER_ID))
                .thenReturn(Optional.of(user(PlanType.PRO_YEARLY, Instant.now().plus(30, ChronoUnit.DAYS))));
        when(quotaRepository.findByUserIdAndUsageDate(eq(USER_ID), any(LocalDate.class)))
                .thenReturn(Optional.empty());

        AccountResponse response = service.getAccount(USER_ID);

        assertTrue(response.quota().pro_active());
        assertNull(response.quota().roleplay_daily_limit());
        assertNull(response.quota().roleplay_remaining_today());
    }
}
