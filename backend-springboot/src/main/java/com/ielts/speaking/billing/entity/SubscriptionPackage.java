package com.ielts.speaking.billing.entity;

import com.ielts.speaking.identity.entity.PlanType;

/**
 * Purchasable time-based plans and the plan they grant on payment.
 *
 * Legacy credit packages (CREDIT_10, CREDIT_30) were removed from the pricing
 * screen; orders referencing them that were already paid stay fulfilled.
 */
public enum SubscriptionPackage {
    PRO_WEEKLY(39_000L, PlanType.PRO_WEEKLY, 7),
    PRO_MONTHLY(89_000L, PlanType.PRO_MONTHLY, 30),
    PRO_YEARLY(399_000L, PlanType.PRO_YEARLY, 365);

    private final long priceVnd;
    private final PlanType planType;
    private final int durationDays;

    SubscriptionPackage(long priceVnd, PlanType planType, int durationDays) {
        this.priceVnd = priceVnd;
        this.planType = planType;
        this.durationDays = durationDays;
    }

    public long getPriceVnd() {
        return priceVnd;
    }

    public PlanType getPlanType() {
        return planType;
    }

    public int getDurationDays() {
        return durationDays;
    }

    public String getDisplayName() {
        return switch (this) {
            case PRO_WEEKLY -> "Pro Tuần";
            case PRO_MONTHLY -> "Pro Tháng";
            case PRO_YEARLY -> "Pro Năm";
        };
    }

    public String getDescription() {
        return switch (this) {
            case PRO_WEEKLY -> "7 ngày · không giới hạn";
            case PRO_MONTHLY -> "30 ngày · không giới hạn";
            case PRO_YEARLY -> "365 ngày · không giới hạn";
        };
    }

    public static SubscriptionPackage fromCode(String code) {
        if (code == null) {
            return null;
        }
        for (SubscriptionPackage value : values()) {
            if (value.name().equals(code)) {
                return value;
            }
        }
        return null;
    }
}
