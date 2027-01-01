package com.ielts.speaking.billing.repository;

import com.ielts.speaking.billing.entity.PaymentOrder;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PaymentOrderRepository extends JpaRepository<PaymentOrder, UUID> {

    Optional<PaymentOrder> findByOrderCode(Long orderCode);

    java.util.List<PaymentOrder> findByUserIdOrderByCreatedAtDesc(UUID userId);

    @Modifying
    @Query(value = """
        UPDATE payment_orders
        SET status = 'PAID',
            gateway_tx_id = :gatewayTxId,
            paid_at = :paidAt
        WHERE order_code = :orderCode
          AND status = 'PENDING'
          AND amount_vnd <= :paidAmount
        """, nativeQuery = true)
    int markPaidIfPending(
            @Param("orderCode") Long orderCode,
            @Param("gatewayTxId") String gatewayTxId,
            @Param("paidAt") Instant paidAt,
            @Param("paidAmount") Long paidAmount
    );
}
