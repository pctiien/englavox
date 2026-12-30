package com.ielts.speaking.entity;

/**
 * Identifies which quota bucket paid for a speaking submission.
 * Stored in the {@code speaking_submissions.quota_source} column.
 */
public enum QuotaSource {
    FREE_DAILY,
    PAID_CREDIT,
    PRO_SUB
}
