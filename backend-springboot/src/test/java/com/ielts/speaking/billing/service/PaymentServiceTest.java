package com.ielts.speaking.billing.service;

import com.ielts.speaking.billing.entity.PaymentOrder;
import com.ielts.speaking.billing.entity.PaymentStatus;
import com.ielts.speaking.billing.entity.SubscriptionPackage;
import com.ielts.speaking.billing.repository.DiscountRepository;
import com.ielts.speaking.billing.repository.PaymentOrderRepository;
import com.ielts.speaking.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PaymentServiceTest {

    private PaymentOrderRepository orderRepository;
    private UserRepository userRepository;
    private PlanQueueService planQueueService;
    private DiscountRepository discountRepository;
    private PaymentService paymentService;

    @BeforeEach
    void setUp() {
        orderRepository = Mockito.mock(PaymentOrderRepository.class);
        userRepository = Mockito.mock(UserRepository.class);
        planQueueService = Mockito.mock(PlanQueueService.class);
        discountRepository = Mockito.mock(DiscountRepository.class);
        paymentService = new PaymentService(orderRepository, userRepository, planQueueService,
                discountRepository, "970422", "MB Bank", "0000000000", "IELTS SPEAKING AI");
    }

    @Test
    void proMonthlyFulfillmentEnqueuesPlan() {
        long orderCode = 12345680L;
        PaymentOrder order = pendingOrder(orderCode, "PRO_MONTHLY", 89000L);
        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(89000L))).thenReturn(1);
        when(orderRepository.findByOrderCode(orderCode)).thenReturn(Optional.of(order));

        assertTrue(paymentService.fulfillOrder(orderCode, 89000L, "tx-3"));
        verify(planQueueService).enqueue(eq(order.getUserId()), eq(SubscriptionPackage.PRO_MONTHLY), eq(order.getId()), any());
        verify(planQueueService).refresh(eq(order.getUserId()), any());
    }

    @Test
    void proWeeklyFulfillmentEnqueuesPlan() {
        long orderCode = 12345681L;
        PaymentOrder order = pendingOrder(orderCode, "PRO_WEEKLY", 39000L);
        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(39000L))).thenReturn(1);
        when(orderRepository.findByOrderCode(orderCode)).thenReturn(Optional.of(order));

        assertTrue(paymentService.fulfillOrder(orderCode, 39000L, "tx-4"));
        verify(planQueueService).enqueue(eq(order.getUserId()), eq(SubscriptionPackage.PRO_WEEKLY), eq(order.getId()), any());
    }

    @Test
    void duplicateCallbackDoesNotEnqueueTwice() {
        long orderCode = 12345682L;
        PaymentOrder order = pendingOrder(orderCode, "PRO_YEARLY", 399000L);
        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(399000L))).thenReturn(0);
        when(orderRepository.findByOrderCode(orderCode)).thenReturn(Optional.of(order));

        assertFalse(paymentService.fulfillOrder(orderCode, 399000L, "tx-5"));
        verify(planQueueService, never()).enqueue(any(), any(), any(), any());
    }

    @Test
    void packagesExposeThreePlans() {
        when(discountRepository.findAll()).thenReturn(List.of());
        var packages = paymentService.getPackages();
        assertEquals(3, packages.size());
        assertEquals("PRO_WEEKLY", packages.get(0).code());
        assertEquals(39000L, packages.get(0).price_vnd());
        assertEquals("PRO_MONTHLY", packages.get(1).code());
        assertEquals(89000L, packages.get(1).price_vnd());
        assertEquals("PRO_YEARLY", packages.get(2).code());
        assertEquals(399000L, packages.get(2).price_vnd());
    }

    private static PaymentOrder pendingOrder(long orderCode, String packageCode, long amount) {
        PaymentOrder order = new PaymentOrder();
        order.setId(java.util.UUID.randomUUID());
        order.setOrderCode(orderCode);
        order.setUserId(java.util.UUID.randomUUID());
        order.setPackageCode(SubscriptionPackage.fromCode(packageCode));
        order.setAmountVnd(amount);
        order.setStatus(PaymentStatus.PENDING);
        return order;
    }
}
