package com.ielts.speaking.identity.entity;

/**
 * Subscription plan values stored in the {@code users.plan_type} column.
 *
 * Pro plans are time-based (weekly / monthly / yearly). The legacy
 * {@code PRO_MONTHLY} value remains compatible with the existing monthly
 * subscription; new purchases use PRO_WEEKLY / PRO_MONTHLY / PRO_YEARLY.
 */
public enum PlanType {
    FREE,
    PRO_WEEKLY,
    PRO_MONTHLY,
    PRO_YEARLY;

    /** True for any time-based Pro plan. */
    public boolean isPro() {
        return this == PRO_WEEKLY || this == PRO_MONTHLY || this == PRO_YEARLY;
    }

    public int durationDays() {
        return switch (this) {
            case PRO_WEEKLY -> 7;
            case PRO_MONTHLY -> 30;
            case PRO_YEARLY -> 365;
            default -> 0;
        };
    }

    public String displayName() {
        return switch (this) {
            case PRO_WEEKLY -> "Pro Tuần";
            case PRO_MONTHLY -> "Pro Tháng";
            case PRO_YEARLY -> "Pro Năm";
            default -> "Free";
        };
    }
}
