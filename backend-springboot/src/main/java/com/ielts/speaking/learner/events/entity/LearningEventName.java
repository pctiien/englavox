package com.ielts.speaking.learner.events.entity;

import java.util.Arrays;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * The learner event taxonomy. The lowercase wire values are the public API contract and must
 * stay stable: stored rows, frontend callers and existing clients use them verbatim.
 */
public enum LearningEventName {
    ONBOARDING_STARTED("onboarding_started"),
    ONBOARDING_COMPLETED("onboarding_completed"),
    PLACEMENT_STARTED("placement_started"),
    PLACEMENT_COMPLETED("placement_completed"),
    GOAL_SET("goal_set"),
    ATTEMPT_STARTED("attempt_started"),
    ATTEMPT_SUBMITTED("attempt_submitted"),
    FEEDBACK_VIEWED("feedback_viewed"),
    FIX_SELECTED("fix_selected"),
    RETRY_STARTED("retry_started"),
    RETRY_COMPLETED("retry_completed"),
    SRS_CARD_ADDED("srs_card_added"),
    SRS_REVIEWED("srs_reviewed"),
    PLAN_OPENED("plan_opened"),
    PLAN_ITEM_STARTED("plan_item_started"),
    PLAN_ITEM_COMPLETED("plan_item_completed"),
    PLAN_ITEM_SKIPPED("plan_item_skipped"),
    PHONEME_DRILL_STARTED("phoneme_drill_started"),
    PHONEME_DRILL_COMPLETED("phoneme_drill_completed"),
    ROLEPLAY_STARTED("roleplay_started"),
    ROLEPLAY_ENDED("roleplay_ended"),
    ROLEPLAY_HISTORY_VIEWED("roleplay_history_viewed"),
    EXAM_STARTED("exam_started"),
    EXAM_PART_COMPLETED("exam_part_completed"),
    EXAM_COMPLETED("exam_completed"),
    EXAM_ABANDONED("exam_abandoned"),
    QUOTA_EXHAUSTED("quota_exhausted"),
    PAYWALL_VIEWED("paywall_viewed"),
    UPGRADE_STARTED("upgrade_started"),
    SCORE_REPORT_VIEWED("score_report_viewed"),
    LEGACY_IMPORT_COMPLETED("legacy_import_completed"),
    VOCAB_NOTEBOOK_CREATED("vocab_notebook_created"),
    VOCAB_NOTEBOOK_DELETED("vocab_notebook_deleted"),
    VOCAB_ENTRY_ADDED("vocab_entry_added"),
    VOCAB_ENTRY_DELETED("vocab_entry_deleted"),
    FLASHCARD_REVIEWED("flashcard_reviewed"),
    MOCK_SESSION_SAVED("mock_session_saved"),
    ROLEPLAY_MESSAGE_ADDED("roleplay_message_added"),
    LEARNER_PROFILE_UPDATED("learner_profile_updated");

    private static final Set<String> WIRE_NAMES = Arrays.stream(values())
            .map(LearningEventName::wireName)
            .collect(Collectors.toUnmodifiableSet());

    private final String wireName;

    LearningEventName(String wireName) {
        this.wireName = wireName;
    }

    public String wireName() {
        return wireName;
    }

    /** Resolves an exact lowercase wire name. Unknown or differently-cased input is rejected. */
    public static Optional<LearningEventName> fromWire(String value) {
        if (value == null) return Optional.empty();
        return Arrays.stream(values())
                .filter(candidate -> candidate.wireName.equals(value))
                .findFirst();
    }

    public static boolean isKnownWireName(String value) {
        return value != null && WIRE_NAMES.contains(value);
    }

    @Override
    public String toString() {
        return wireName;
    }
}
