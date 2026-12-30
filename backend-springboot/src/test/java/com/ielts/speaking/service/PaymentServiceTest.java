package com.ielts.speaking.service;

import com.ielts.speaking.entity.PaymentOrder;
import com.ielts.speaking.entity.PaymentStatus;
import com.ielts.speaking.entity.SubscriptionPackage;
import com.ielts.speaking.repository.PaymentOrderRepository;
import com.ielts.speaking.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class PaymentServiceTest {

    private PaymentOrderRepository orderRepository;
    private UserRepository userRepository;
    private PaymentService paymentService;

    @BeforeEach
    void setUp() {
        orderRepository = Mockito.mock(PaymentOrderRepository.class);
        userRepository = Mockito.mock(UserRepository.class);
        paymentService = new PaymentService(orderRepository, userRepository, "970422", "MB Bank", "0000000000", "IELTS SPEAKING AI");
    }

    @Test
    void credit10FulfillmentAddsTenCreditsOnlyOnce() {
        long orderCode = 12345678L;
        PaymentOrder order = pendingOrder(orderCode, "CREDIT_10", 49000L);
        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(49000L))).thenReturn(1);
        when(orderRepository.findByOrderCode(orderCode)).thenReturn(Optional.of(order));

        assertTrue(paymentService.fulfillOrder(orderCode, 49000L, "tx-1"));
        verify(userRepository).addPaidCredits(order.getUserId(), 10);
        verify(userRepository, never()).extendProPlan(any(), any());

        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(49000L))).thenReturn(0);
        assertFalse(paymentService.fulfillOrder(orderCode, 49000L, "tx-1"));
        verify(userRepository, times(1)).addPaidCredits(order.getUserId(), 10);
    }

    @Test
    void credit30FulfillmentAddsThirtyCredits() {
        long orderCode = 12345679L;
        PaymentOrder order = pendingOrder(orderCode, "CREDIT_30", 129000L);
        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(129000L))).thenReturn(1);
        when(orderRepository.findByOrderCode(orderCode)).thenReturn(Optional.of(order));

        assertTrue(paymentService.fulfillOrder(orderCode, 129000L, "tx-2"));
        verify(userRepository).addPaidCredits(order.getUserId(), 30);
    }

    @Test
    void proMonthlyFulfillmentExtendsPlan() {
        long orderCode = 12345680L;
        PaymentOrder order = pendingOrder(orderCode, "PRO_MONTHLY", 199000L);
        when(orderRepository.markPaidIfPending(eq(orderCode), any(), any(), eq(199000L))).thenReturn(1);
        when(orderRepository.findByOrderCode(orderCode)).thenReturn(Optional.of(order));

        assertTrue(paymentService.fulfillOrder(orderCode, 199000L, "tx-3"));
        verify(userRepository).extendProPlan(eq(order.getUserId()), any());
    }

    private static PaymentOrder pendingOrder(long orderCode, String packageCode, long amount) {
        PaymentOrder order = new PaymentOrder();
        order.setOrderCode(orderCode);
        order.setUserId(java.util.UUID.randomUUID());
        order.setPackageCode(SubscriptionPackage.fromCode(packageCode));
        order.setAmountVnd(amount);
        order.setStatus(PaymentStatus.PENDING);
        return order;
    }
}
