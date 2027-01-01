package com.ielts.speaking.billing.service;

import com.ielts.speaking.billing.dto.OrderCreateResponse;
import com.ielts.speaking.billing.dto.OrderStatusResponse;
import com.ielts.speaking.billing.dto.PackageResponse;
import com.ielts.speaking.billing.dto.PaymentHistoryItem;
import com.ielts.speaking.billing.dto.PlanQueueItemDto;
import com.ielts.speaking.billing.entity.Discount;
import com.ielts.speaking.billing.entity.DiscountType;
import com.ielts.speaking.billing.entity.PaymentOrder;
import com.ielts.speaking.billing.entity.PaymentStatus;
import com.ielts.speaking.billing.entity.PlanQueueStatus;
import com.ielts.speaking.identity.entity.PlanType;
import com.ielts.speaking.billing.entity.SubscriptionPackage;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.billing.entity.UserPlanQueue;
import com.ielts.speaking.billing.repository.DiscountRepository;
import com.ielts.speaking.billing.repository.PaymentOrderRepository;
import com.ielts.speaking.identity.repository.UserRepository;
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
import java.util.List;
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
    public OrderCreateResponse createOrder(UUID userId, String packageCode) {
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
        List<PlanQueueItemDto> queue = planQueueService.queueView(userId);
        for (PlanQueueItemDto m : queue) {
            Instant ends = Instant.parse(m.ends_at());
            if (ends.isAfter(projected)) projected = ends;
            if ("QUEUED".equals(m.status())) pendingNames.add(m.display_name());
        }
        if (!queue.isEmpty()) {
            PlanQueueItemDto first = queue.get(0);
            if ("ACTIVE".equals(first.status())) base = Instant.parse(first.ends_at());
        }
        Instant projectedExpiry = projected.plusSeconds(pkg.getDurationDays() * 86400L);
        Instant currentExpiry = user.getPlanExpiresAt();

        return new OrderCreateResponse(
                orderCode,
                pkg.name(),
                pkg.getDisplayName(),
                finalAmount,
                originalAmount,
                discountVnd,
                applied == null ? null : applied.getName(),
                PaymentStatus.PENDING.name(),
                transferNote,
                vietQrUrl,
                bankName,
                bankCode,
                accountNumber,
                accountName,
                0,
                pkg.getDurationDays(),
                currentExpiry == null ? null : currentExpiry.toString(),
                projectedExpiry.toString(),
                base.toString(),
                pendingNames
        );
    }

    /** Public package catalogue with the currently active discount (for the pricing page). */
    public List<PackageResponse> getPackages() {
        Instant now = Instant.now();
        List<PackageResponse> out = new ArrayList<>();
        for (SubscriptionPackage pkg : SubscriptionPackage.values()) {
            Discount d = findActiveDiscount(pkg, now);
            long original = pkg.getPriceVnd();
            long discount = d == null ? 0 : computeDiscount(d, original);
            out.add(new PackageResponse(
                    pkg.name(),
                    pkg.getDisplayName(),
                    pkg.getDescription(),
                    original,
                    discount,
                    Math.max(0, original - discount),
                    d == null ? null : d.getName(),
                    d == null ? null : d.getDiscountType().name(),
                    d == null ? null : d.getDiscountValue(),
                    d == null || d.getEndsAt() == null ? null : d.getEndsAt().toString(),
                    pkg.getDurationDays()));
        }
        return out;
    }

    @Transactional
    public OrderStatusResponse getOrderStatus(UUID userId, long orderCode) {
        PaymentOrder order = paymentOrderRepository.findByOrderCode(orderCode)
                .filter(o -> o.getUserId().equals(userId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment order not found."));
        var user = userRepository.findById(userId).orElse(null);
        SubscriptionPackage pkg = order.resolvePackage();
        String pkgName = pkg == null ? legacyPackageName(order.getPackageCode()) : pkg.getDisplayName();
        String pkgCode = order.getPackageCode();
        String transferNote = "IELTS" + order.getOrderCode();
        String vietQrUrl = buildVietQrUrl(order.getAmountVnd(), transferNote);
        return new OrderStatusResponse(
                order.getOrderCode(),
                pkgCode,
                pkgName,
                order.getAmountVnd(),
                order.getDiscountVnd() == null ? 0 : order.getDiscountVnd(),
                order.getStatus().name(),
                order.getPaidAt() == null ? "" : order.getPaidAt().toString(),
                transferNote,
                vietQrUrl,
                bankName,
                bankCode,
                accountNumber,
                accountName,
                0,
                pkg == null ? 0 : pkg.getDurationDays(),
                user == null || user.getPlanExpiresAt() == null ? null : user.getPlanExpiresAt().toString()
        );
    }

    private static String legacyPackageName(String code) {
        if ("CREDIT_10".equals(code)) return "Credit 10";
        if ("CREDIT_30".equals(code)) return "Credit 30";
        return code == null ? "" : code;
    }

    /** Payment history for the authenticated user, newest first. */
    public List<PaymentHistoryItem> getHistory(UUID userId) {
        List<PaymentOrder> orders = paymentOrderRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<PaymentHistoryItem> out = new ArrayList<>();
        for (PaymentOrder o : orders) {
            SubscriptionPackage hp = o.resolvePackage();
            out.add(new PaymentHistoryItem(
                    o.getOrderCode(),
                    o.getPackageCode(),
                    hp == null ? legacyPackageName(o.getPackageCode()) : hp.getDisplayName(),
                    o.getAmountVnd(),
                    o.getDiscountVnd() == null ? 0 : o.getDiscountVnd(),
                    o.getStatus().name(),
                    o.getPaidAt() == null ? null : o.getPaidAt().toString(),
                    o.getCreatedAt() == null ? null : o.getCreatedAt().toString()));
        }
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
