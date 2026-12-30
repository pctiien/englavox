package com.ielts.speaking.entity;

/**
 * Purchasable packages, their VietQR price in VND, and the benefit granted on payment.
 */
public enum SubscriptionPackage {
    CREDIT_10(49_000L, 10, false),
    CREDIT_30(129_000L, 30, false),
    PRO_MONTHLY(199_000L, 0, true);

    private final long priceVnd;
    private final int credits;
    private final boolean proPlan;

    SubscriptionPackage(long priceVnd, int credits, boolean proPlan) {
        this.priceVnd = priceVnd;
        this.credits = credits;
        this.proPlan = proPlan;
    }

    public long getPriceVnd() {
        return priceVnd;
    }

    public int getCredits() {
        return credits;
    }

    public boolean isProPlan() {
        return proPlan;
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
