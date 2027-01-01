package com.ielts.speaking.roleplay.service;

import com.ielts.speaking.billing.service.PlanQueueService;
import com.ielts.speaking.quota.entity.DailyUsageQuota;
import com.ielts.speaking.identity.entity.PlanType;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.quota.repository.QuotaRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class RoleplayQuotaServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");

    private QuotaRepository quotaRepository;
    private UserRepository userRepository;
    private PlanQueueService planQueueService;
    private RoleplayQuotaService service;

    @BeforeEach
    void setUp() {
        quotaRepository = Mockito.mock(QuotaRepository.class);
        userRepository = Mockito.mock(UserRepository.class);
        planQueueService = Mockito.mock(PlanQueueService.class);
        service = new RoleplayQuotaService(quotaRepository, userRepository, planQueueService);
    }

    private static User user(PlanType planType, Instant expiresAt) {
        User user = new User();
        user.setId(USER_ID);
        user.setPlanType(planType);
        user.setPlanExpiresAt(expiresAt);
        return user;
    }

    private static DailyUsageQuota quotaRow(int roleplayUsed) {
        DailyUsageQuota row = new DailyUsageQuota();
        row.setRoleplayUsedCount(roleplayUsed);
        return row;
    }

    @Test
    void freeUserConsumesOneTurnAndGetsRemainingCount() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user(PlanType.FREE, null)));
        when(quotaRepository.consumeRoleplayQuota(eq(USER_ID), any(LocalDate.class), eq(2))).thenReturn(1);
        when(quotaRepository.findByUserIdAndUsageDate(eq(USER_ID), any(LocalDate.class)))
                .thenReturn(Optional.of(quotaRow(1)));

        RoleplayQuotaService.Quota quota = service.consume(USER_ID);

        assertEquals(2, quota.dailyLimit());
        assertEquals(1, quota.remainingToday());
        verify(quotaRepository).initDailyQuotaIfAbsent(eq(USER_ID), any(LocalDate.class));
        verify(planQueueService).refresh(eq(USER_ID), any(Instant.class));
    }

    @Test
    void secondTurnReportsZeroRemaining() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user(PlanType.FREE, null)));
        when(quotaRepository.consumeRoleplayQuota(eq(USER_ID), any(LocalDate.class), eq(2))).thenReturn(1);
        when(quotaRepository.findByUserIdAndUsageDate(eq(USER_ID), any(LocalDate.class)))
                .thenReturn(Optional.of(quotaRow(2)));

        RoleplayQuotaService.Quota quota = service.consume(USER_ID);

        assertEquals(2, quota.dailyLimit());
        assertEquals(0, quota.remainingToday());
    }

    @Test
    void freeUserIsBlockedAfterTwoTurns() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(user(PlanType.FREE, null)));
        when(quotaRepository.consumeRoleplayQuota(eq(USER_ID), any(LocalDate.class), eq(2))).thenReturn(0);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.consume(USER_ID));

        assertEquals(HttpStatus.PAYMENT_REQUIRED, exception.getStatusCode());
        verify(quotaRepository, never()).findByUserIdAndUsageDate(eq(USER_ID), any(LocalDate.class));
    }

    @Test
    void activeProUserIsUnlimitedAndDoesNotTouchTheCounter() {
        when(userRepository.findById(USER_ID))
                .thenReturn(Optional.of(user(PlanType.PRO_MONTHLY, Instant.now().plus(10, ChronoUnit.DAYS))));

        RoleplayQuotaService.Quota quota = service.consume(USER_ID);

        assertNull(quota.dailyLimit());
        assertNull(quota.remainingToday());
        verify(quotaRepository, never()).initDailyQuotaIfAbsent(any(), any());
        verify(quotaRepository, never()).consumeRoleplayQuota(any(), any(), anyInt());
        verify(planQueueService).refresh(eq(USER_ID), any(Instant.class));
    }

    @Test
    void expiredProFallsBackToTheFreeLimit() {
        when(userRepository.findById(USER_ID))
                .thenReturn(Optional.of(user(PlanType.PRO_MONTHLY, Instant.now().minus(1, ChronoUnit.DAYS))));
        when(quotaRepository.consumeRoleplayQuota(eq(USER_ID), any(LocalDate.class), eq(2))).thenReturn(1);
        when(quotaRepository.findByUserIdAndUsageDate(eq(USER_ID), any(LocalDate.class)))
                .thenReturn(Optional.of(quotaRow(1)));

        RoleplayQuotaService.Quota quota = service.consume(USER_ID);

        assertEquals(2, quota.dailyLimit());
        assertEquals(1, quota.remainingToday());
        verify(quotaRepository).initDailyQuotaIfAbsent(eq(USER_ID), any(LocalDate.class));
    }

    @Test
    void refundReturnsTodaysTurnToTheCounter() {
        service.refund(USER_ID);

        verify(quotaRepository).refundRoleplayQuota(eq(USER_ID), any(LocalDate.class));
    }

    @Test
    void missingUserReturnsNotFound() {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.consume(USER_ID));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
        verify(quotaRepository, never()).initDailyQuotaIfAbsent(any(), any());
        verify(quotaRepository, never()).consumeRoleplayQuota(any(), any(), anyInt());
    }
}
