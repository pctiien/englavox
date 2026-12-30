package com.ielts.speaking.service;

import com.ielts.speaking.entity.PaymentOrder;
import com.ielts.speaking.entity.PaymentStatus;
import com.ielts.speaking.entity.SubscriptionPackage;
import com.ielts.speaking.repository.PaymentOrderRepository;
import com.ielts.speaking.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

@Service
public class PaymentService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final PaymentOrderRepository paymentOrderRepository;
    private final UserRepository userRepository;
    private final String bankCode;
    private final String bankName;
    private final String accountNumber;
    private final String accountName;

    public PaymentService(
            PaymentOrderRepository paymentOrderRepository,
            UserRepository userRepository,
            @Value("${app.payment.bank-code}") String bankCode,
            @Value("${app.payment.bank-name:}") String bankName,
            @Value("${app.payment.account-number}") String accountNumber,
            @Value("${app.payment.account-name}") String accountName
    ) {
        this.paymentOrderRepository = paymentOrderRepository;
        this.userRepository = userRepository;
        this.bankCode = bankCode;
        this.bankName = bankName == null || bankName.isBlank() ? bankCode : bankName;
        this.accountNumber = accountNumber;
        this.accountName = accountName;
    }

    @Transactional
    public Map<String, Object> createOrder(UUID userId, String packageCode) {
        SubscriptionPackage pkg = SubscriptionPackage.fromCode(packageCode);
        if (pkg == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported package code: " + packageCode);
        }
        var user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

        long amountVnd = pkg.getPriceVnd();
        long orderCode = generateOrderCode();

        PaymentOrder order = new PaymentOrder();
        order.setOrderCode(orderCode);
        order.setUserId(userId);
        order.setPackageCode(pkg);
        order.setAmountVnd(amountVnd);
        order.setStatus(PaymentStatus.PENDING);
        paymentOrderRepository.save(order);

        String transferNote = "IELTS" + orderCode;
        String amountParam = String.format("%d", amountVnd);
        String descriptionParam = URLEncoder.encode(transferNote, StandardCharsets.UTF_8);
        String vietQrUrl = String.format(
                "https://img.vietqr.io/image/%s-%s-compact2.png?amount=%s&addInfo=%s&accountName=%s",
                bankCode,
                accountNumber,
                amountParam,
                descriptionParam,
                URLEncoder.encode(accountName, StandardCharsets.UTF_8)
        );

        // Project the plan expiry after this package so the checkout screen can show
        // "Còn X ngày → Y ngày, dùng đến <date>".
        java.time.Instant now = java.time.Instant.now();
        java.time.Instant currentExpiry = user.getPlanExpiresAt() != null && user.getPlanExpiresAt().isAfter(now)
                ? user.getPlanExpiresAt() : now;
        java.time.Instant projectedExpiry = pkg.isProPlan()
                ? currentExpiry.plus(java.time.Duration.ofDays(30))
                : currentExpiry;

        Map<String, Object> response = new java.util.LinkedHashMap<>();
        response.put("order_code", orderCode);
        response.put("package_code", pkg.name());
        response.put("amount_vnd", amountVnd);
        response.put("status", PaymentStatus.PENDING.name());
        response.put("transfer_note", transferNote);
        response.put("vietqr_url", vietQrUrl);
        response.put("bank_name", bankName);
        response.put("bank_code", bankCode);
        response.put("account_number", accountNumber);
        response.put("account_name", accountName);
        response.put("credits_granted", pkg.getCredits());
        response.put("plan_extension_days", pkg.isProPlan() ? 30 : 0);
        response.put("plan_expires_at", user.getPlanExpiresAt() == null ? null : user.getPlanExpiresAt().toString());
        response.put("projected_plan_expires_at", projectedExpiry.toString());
        response.put("current_plan_expires_at", currentExpiry.toString());
        return response;
    }

    public Map<String, Object> getOrderStatus(UUID userId, long orderCode) {
        PaymentOrder order = paymentOrderRepository.findByOrderCode(orderCode)
                .filter(o -> o.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        SubscriptionPackage pkg = order.getPackageCode();
        String transferNote = "IELTS" + order.getOrderCode();
        String amountParam = String.format("%d", order.getAmountVnd());
        String descriptionParam = URLEncoder.encode(transferNote, StandardCharsets.UTF_8);
        String vietQrUrl = String.format(
                "https://img.vietqr.io/image/%s-%s-compact2.png?amount=%s&addInfo=%s&accountName=%s",
                bankCode,
                accountNumber,
                amountParam,
                descriptionParam,
                URLEncoder.encode(accountName, StandardCharsets.UTF_8)
        );
        Map<String, Object> response = new java.util.LinkedHashMap<>();
        response.put("order_code", order.getOrderCode());
        response.put("package_code", pkg.name());
        response.put("amount_vnd", order.getAmountVnd());
        response.put("status", order.getStatus().name());
        response.put("paid_at", order.getPaidAt() == null ? "" : order.getPaidAt().toString());
        response.put("transfer_note", transferNote);
        response.put("vietqr_url", vietQrUrl);
        response.put("bank_name", bankName);
        response.put("bank_code", bankCode);
        response.put("account_number", accountNumber);
        response.put("account_name", accountName);
        response.put("credits_granted", pkg.getCredits());
        response.put("plan_extension_days", pkg.isProPlan() ? 30 : 0);
        return response;
    }

    @Transactional
    public boolean fulfillOrder(long orderCode, long paidAmount, String gatewayTxId) {
        int updated = paymentOrderRepository.markPaidIfPending(
                orderCode, gatewayTxId, Instant.now(), paidAmount);
        if (updated == 0) {
            return false;
        }
        PaymentOrder order = paymentOrderRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));

        SubscriptionPackage pkg = order.getPackageCode();
        if (pkg.isProPlan()) {
            userRepository.extendProPlan(order.getUserId(), Instant.now());
        } else {
            userRepository.addPaidCredits(order.getUserId(), pkg.getCredits());
        }
        return true;
    }

    private static long generateOrderCode() {
        // Keep the 8-digit VietQR transfer note format (IELTS<orderCode>).
        return 10_000_000L + RANDOM.nextInt(90_000_000);
    }
}
