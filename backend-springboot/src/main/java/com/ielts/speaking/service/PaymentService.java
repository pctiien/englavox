package com.ielts.speaking.service;

import com.ielts.speaking.entity.Discount;
import com.ielts.speaking.entity.DiscountType;
import com.ielts.speaking.entity.PaymentOrder;
import com.ielts.speaking.entity.PaymentStatus;
import com.ielts.speaking.entity.PlanQueueStatus;
import com.ielts.speaking.entity.PlanType;
import com.ielts.speaking.entity.SubscriptionPackage;
import com.ielts.speaking.entity.User;
import com.ielts.speaking.entity.UserPlanQueue;
import com.ielts.speaking.repository.DiscountRepository;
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
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class PaymentService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final PaymentOrderRepository paymentOrderRepository;
    private final UserRepository userRepository;
    private final PlanQueueService planQueueService;
    private final DiscountRepository discountRepository;
    private final String bankCode;
    private final String bankName;
    private final String accountNumber;
    private final String accountName;

    public PaymentService(
            PaymentOrderRepository paymentOrderRepository,
            UserRepository userRepository,
            PlanQueueService planQueueService,
            DiscountRepository discountRepository,
            @Value("${app.payment.bank-code}") String bankCode,
            @Value("${app.payment.bank-name:}") String bankName,
            @Value("${app.payment.account-number}") String accountNumber,
            @Value("${app.payment.account-name}") String accountName
    ) {
        this.paymentOrderRepository = paymentOrderRepository;
        this.userRepository = userRepository;
        this.planQueueService = planQueueService;
        this.discountRepository = discountRepository;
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
        Instant now = Instant.now();
        planQueueService.refresh(userId, now);

        long originalAmount = pkg.getPriceVnd();
        Discount applied = findActiveDiscount(pkg, now);
        long discountVnd = applied == null ? 0L : computeDiscount(applied, originalAmount);
        long finalAmount = Math.max(0L, originalAmount - discountVnd);
        if (applied != null && discountRepository.consumeIfAvailable(applied.getId()) == 0) {
            applied = null;
            discountVnd = 0L;
            finalAmount = originalAmount;
        }

        long orderCode = generateOrderCode();
        PaymentOrder order = new PaymentOrder();
        order.setOrderCode(orderCode);
        order.setUserId(userId);
        order.setPackageCode(pkg);
        order.setAmountVnd(finalAmount);
        order.setDiscountId(applied == null ? null : applied.getId());
        order.setDiscountVnd(discountVnd);
        order.setStatus(PaymentStatus.PENDING);
        paymentOrderRepository.save(order);

        String transferNote = "IELTS" + orderCode;
        String vietQrUrl = buildVietQrUrl(finalAmount, transferNote);

        // Project the plan end after this purchase: the new plan runs after every
        // currently active/queued plan (purchase order queue).
        Instant base = now;
        Instant projected = now;
        List<String> pendingNames = new ArrayList<>();
        List<Map<String, Object>> queue = planQueueService.queueView(userId);
        for (Map<String, Object> m : queue) {
            String st = String.valueOf(m.get("status"));
            Instant ends = Instant.parse(String.valueOf(m.get("ends_at")));
            if (ends.isAfter(projected)) projected = ends;
            if ("QUEUED".equals(st)) pendingNames.add(String.valueOf(m.get("display_name")));
        }
        if (!queue.isEmpty()) {
            Map<String, Object> first = queue.get(0);
            if ("ACTIVE".equals(String.valueOf(first.get("status")))) base = Instant.parse(String.valueOf(first.get("ends_at")));
        }
        Instant projectedExpiry = projected.plusSeconds(pkg.getDurationDays() * 86400L);
        Instant currentExpiry = user.getPlanExpiresAt();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("order_code", orderCode);
        response.put("package_code", pkg.name());
        response.put("package_name", pkg.getDisplayName());
        response.put("amount_vnd", finalAmount);
        response.put("original_amount_vnd", originalAmount);
        response.put("discount_vnd", discountVnd);
        response.put("discount_name", applied == null ? null : applied.getName());
        response.put("status", PaymentStatus.PENDING.name());
        response.put("transfer_note", transferNote);
        response.put("vietqr_url", vietQrUrl);
        response.put("bank_name", bankName);
        response.put("bank_code", bankCode);
        response.put("account_number", accountNumber);
        response.put("account_name", accountName);
        response.put("credits_granted", 0);
        response.put("plan_extension_days", pkg.getDurationDays());
        response.put("plan_expires_at", currentExpiry == null ? null : currentExpiry.toString());
        response.put("projected_plan_expires_at", projectedExpiry.toString());
        response.put("current_plan_expires_at", base.toString());
        response.put("pending_plans", pendingNames);
        return response;
    }

    /** Public package catalogue with the currently active discount (for the pricing page). */
    public List<Map<String, Object>> getPackages() {
        Instant now = Instant.now();
        List<Map<String, Object>> out = new ArrayList<>();
        for (SubscriptionPackage pkg : SubscriptionPackage.values()) {
            Discount d = findActiveDiscount(pkg, now);
            long original = pkg.getPriceVnd();
            long discount = d == null ? 0 : computeDiscount(d, original);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("code", pkg.name());
            m.put("name", pkg.getDisplayName());
            m.put("description", pkg.getDescription());
            m.put("price_vnd", original);
            m.put("discount_vnd", discount);
            m.put("final_price_vnd", Math.max(0, original - discount));
            m.put("discount_name", d == null ? null : d.getName());
            m.put("discount_type", d == null ? null : d.getDiscountType().name());
            m.put("discount_value", d == null ? null : d.getDiscountValue());
            m.put("discount_ends_at", d == null || d.getEndsAt() == null ? null : d.getEndsAt().toString());
            m.put("duration_days", pkg.getDurationDays());
            out.add(m);
        }
        return out;
    }

    @Transactional
    public Map<String, Object> getOrderStatus(UUID userId, long orderCode) {
        PaymentOrder order = paymentOrderRepository.findByOrderCode(orderCode)
                .filter(o -> o.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        var user = userRepository.findById(userId).orElse(null);
        SubscriptionPackage pkg = order.resolvePackage();
        String pkgName = pkg == null ? legacyPackageName(order.getPackageCode()) : pkg.getDisplayName();
        String pkgCode = order.getPackageCode();
        String transferNote = "IELTS" + order.getOrderCode();
        String vietQrUrl = buildVietQrUrl(order.getAmountVnd(), transferNote);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("order_code", order.getOrderCode());
        response.put("package_code", pkgCode);
        response.put("package_name", pkgName);
        response.put("amount_vnd", order.getAmountVnd());
        response.put("discount_vnd", order.getDiscountVnd() == null ? 0 : order.getDiscountVnd());
        response.put("status", order.getStatus().name());
        response.put("paid_at", order.getPaidAt() == null ? "" : order.getPaidAt().toString());
        response.put("transfer_note", transferNote);
        response.put("vietqr_url", vietQrUrl);
        response.put("bank_name", bankName);
        response.put("bank_code", bankCode);
        response.put("account_number", accountNumber);
        response.put("account_name", accountName);
        response.put("credits_granted", 0);
        response.put("plan_extension_days", pkg == null ? 0 : pkg.getDurationDays());
        response.put("plan_expires_at", user == null || user.getPlanExpiresAt() == null ? null : user.getPlanExpiresAt().toString());
        return response;
    }

    private static String legacyPackageName(String code) {
        if ("CREDIT_10".equals(code)) return "Credit 10";
        if ("CREDIT_30".equals(code)) return "Credit 30";
        return code == null ? "" : code;
    }

    /** Payment history for the authenticated user, newest first. */
    public List<Map<String, Object>> getHistory(UUID userId) {
        List<PaymentOrder> orders = paymentOrderRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<Map<String, Object>> out = new ArrayList<>();
        orders.forEach(o -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("order_code", o.getOrderCode());
                    m.put("package_code", o.getPackageCode());
                    SubscriptionPackage hp = o.resolvePackage();
                    m.put("package_name", hp == null ? legacyPackageName(o.getPackageCode()) : hp.getDisplayName());
                    m.put("amount_vnd", o.getAmountVnd());
                    m.put("discount_vnd", o.getDiscountVnd() == null ? 0 : o.getDiscountVnd());
                    m.put("status", o.getStatus().name());
                    m.put("paid_at", o.getPaidAt() == null ? null : o.getPaidAt().toString());
                    m.put("created_at", o.getCreatedAt() == null ? null : o.getCreatedAt().toString());
                    out.add(m);
                });
        return out;
    }

    @Transactional
    public boolean fulfillOrder(long orderCode, long paidAmount, String gatewayTxId) {
        Instant now = Instant.now();
        int updated = paymentOrderRepository.markPaidIfPending(orderCode, gatewayTxId, now, paidAmount);
        if (updated == 0) return false;
        PaymentOrder order = paymentOrderRepository.findByOrderCode(orderCode)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        SubscriptionPackage pkg = order.resolvePackage();
        if (pkg != null) {
            planQueueService.enqueue(order.getUserId(), pkg, order.getId(), now);
            planQueueService.refresh(order.getUserId(), now);
        }
        return true;
    }

    private String buildVietQrUrl(long amount, String transferNote) {
        String amountParam = String.format("%d", amount);
        String descriptionParam = URLEncoder.encode(transferNote, StandardCharsets.UTF_8);
        return String.format(
                "https://img.vietqr.io/image/%s-%s-compact2.png?amount=%s&addInfo=%s&accountName=%s",
                bankCode,
                accountNumber,
                amountParam,
                descriptionParam,
                URLEncoder.encode(accountName, StandardCharsets.UTF_8));
    }

    private Discount findActiveDiscount(SubscriptionPackage pkg, Instant now) {
        List<Discount> all = discountRepository.findAll();
        return all.stream()
                .filter(d -> d.getPackageCode() == null || d.getPackageCode() == pkg)
                .filter(d -> d.isActiveAt(now))
                .sorted(Comparator.comparing(Discount::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .findFirst()
                .orElse(null);
    }

    private long computeDiscount(Discount d, long originalAmount) {
        if (d.getDiscountType() == DiscountType.PERCENT) {
            long v = d.getDiscountValue() == null ? 0 : d.getDiscountValue();
            long pct = Math.max(0, Math.min(100, v));
            return Math.round(originalAmount * pct / 100.0);
        }
        long v = d.getDiscountValue() == null ? 0 : d.getDiscountValue();
        return Math.max(0, Math.min(v, originalAmount));
    }

    private static long generateOrderCode() {
        return 10_000_000L + RANDOM.nextInt(90_000_000);
    }
}
