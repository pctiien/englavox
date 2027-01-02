package com.ielts.speaking.learner.srs.service;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * FSRS-5 memory-state scheduler.
 *
 * <p>Frozen configuration: FSRS-5, the 19 default weights from ts-fsrs commit
 * 2877a0da6668b6d2f0a1fb08ff8dc418ce936b39, short-term (same-day) updates enabled and target
 * retention 0.9. Formulas and rounding follow the reference implementation. This class only
 * maintains memory state and intervals; queue ordering, persistence and event delivery belong to
 * the surrounding services.</p>
 */
@Component
public class FsrsScheduler {

    public static final String VERSION = "FSRS-5";
    public static final double DESIRED_RETENTION = 0.9;
    public static final boolean ENABLE_SHORT_TERM = true;

    private static final double DECAY = 0.5;
    private static final double FACTOR = 19.0 / 81.0;
    private static final double MIN_STABILITY = 0.01;
    private static final double MAX_STABILITY = 36500.0;
    private static final double MIN_DIFFICULTY = 1.0;
    private static final double MAX_DIFFICULTY = 10.0;

    public static final double[] WEIGHTS = {
            0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575,
            0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621
    };

    /** The memory state of one card. A new card has no state until its first rating. */
    public record MemoryState(double difficulty, double stability) {
    }

    public MemoryState initialState(int rating) {
        requireRating(rating);
        return new MemoryState(initDifficulty(rating), initStability(rating));
    }

    public MemoryState nextState(MemoryState current, long elapsedDays, int rating) {
        requireRating(rating);
        if (elapsedDays < 0) {
            throw new IllegalArgumentException("elapsedDays must not be negative.");
        }
        if (current == null) {
            return initialState(rating);
        }
        double difficulty = current.difficulty();
        double stability = current.stability();
        if (!Double.isFinite(difficulty) || !Double.isFinite(stability)) {
            throw new IllegalArgumentException("Memory state must be finite.");
        }
        if (difficulty < MIN_DIFFICULTY || stability < MIN_STABILITY) {
            throw new IllegalArgumentException("Invalid memory state.");
        }
        double retrievability = forgettingCurve(elapsedDays, stability);
        double nextStability;
        if (elapsedDays == 0 && ENABLE_SHORT_TERM) {
            nextStability = nextShortTermStability(stability, rating);
        } else if (rating == 1) {
            double afterFailure = nextForgetStability(difficulty, stability, retrievability);
            double minimum = ENABLE_SHORT_TERM
                    ? stability / Math.exp(WEIGHTS[17] * WEIGHTS[18])
                    : stability;
            nextStability = clamp(round8(minimum), MIN_STABILITY, afterFailure);
        } else {
            nextStability = nextRecallStability(difficulty, stability, retrievability, rating);
        }
        return new MemoryState(nextDifficulty(difficulty, rating), nextStability);
    }

    public double forgettingCurve(long elapsedDays, double stability) {
        if (elapsedDays < 0) throw new IllegalArgumentException("elapsedDays must not be negative.");
        if (stability <= 0) throw new IllegalArgumentException("stability must be positive.");
        return round8(Math.pow(1 + (FACTOR * elapsedDays) / stability, -DECAY));
    }

    /** Interval in whole days for a memory state at the given desired retention. */
    public int nextIntervalDays(MemoryState state, double desiredRetention) {
        if (state == null) throw new IllegalArgumentException("Memory state is required.");
        if (!Double.isFinite(desiredRetention) || desiredRetention <= 0 || desiredRetention > 1) {
            throw new IllegalArgumentException("Requested retention rate should be in the range (0,1].");
        }
        double intervalModifier = round8((Math.pow(desiredRetention, 1 / -DECAY) - 1) / FACTOR);
        return Math.max((int) Math.round(state.stability() * intervalModifier), 1);
    }

    public int nextIntervalDays(MemoryState state) {
        return nextIntervalDays(state, DESIRED_RETENTION);
    }

    /** The interval each of the four ratings would produce, keyed by rating value 1..4. */
    public Map<Integer, Integer> previewIntervals(MemoryState current, long elapsedDays) {
        Map<Integer, Integer> preview = new LinkedHashMap<>();
        for (int rating = 1; rating <= 4; rating++) {
            MemoryState next = nextState(current, elapsedDays, rating);
            preview.put(rating, nextIntervalDays(next));
        }
        return preview;
    }

    private double initStability(int rating) {
        return clamp(WEIGHTS[rating - 1], MIN_STABILITY, MAX_STABILITY);
    }

    private double initDifficulty(int rating) {
        double value = WEIGHTS[4] - Math.exp((rating - 1) * WEIGHTS[5]) + 1;
        return clamp(round8(value), MIN_DIFFICULTY, MAX_DIFFICULTY);
    }

    private double nextDifficulty(double difficulty, int rating) {
        double delta = -WEIGHTS[6] * (rating - 3);
        double damped = round8((delta * (MAX_DIFFICULTY - difficulty)) / 9);
        double next = difficulty + damped;
        double reverted = round8(WEIGHTS[7] * initDifficulty(4) + (1 - WEIGHTS[7]) * next);
        return clamp(reverted, MIN_DIFFICULTY, MAX_DIFFICULTY);
    }

    private double nextRecallStability(double difficulty, double stability, double retrievability, int rating) {
        double hardPenalty = rating == 2 ? WEIGHTS[15] : 1;
        double easyBonus = rating == 4 ? WEIGHTS[16] : 1;
        double value = stability * (1
                + Math.exp(WEIGHTS[8])
                * (11 - difficulty)
                * Math.pow(stability, -WEIGHTS[9])
                * (Math.exp((1 - retrievability) * WEIGHTS[10]) - 1)
                * hardPenalty
                * easyBonus);
        return round8(clamp(value, MIN_STABILITY, MAX_STABILITY));
    }

    private double nextForgetStability(double difficulty, double stability, double retrievability) {
        double value = WEIGHTS[11]
                * Math.pow(difficulty, -WEIGHTS[12])
                * (Math.pow(stability + 1, WEIGHTS[13]) - 1)
                * Math.exp((1 - retrievability) * WEIGHTS[14]);
        return round8(clamp(value, MIN_STABILITY, MAX_STABILITY));
    }

    private double nextShortTermStability(double stability, int rating) {
        double value = stability * Math.exp(WEIGHTS[17] * (rating - 3 + WEIGHTS[18]));
        return round8(clamp(value, MIN_STABILITY, MAX_STABILITY));
    }

    private static void requireRating(int rating) {
        if (rating < 1 || rating > 4) {
            throw new IllegalArgumentException("Rating must be 1 (Again), 2 (Hard), 3 (Good) or 4 (Easy).");
        }
    }

    private static double round8(double value) {
        return Math.round(value * 100_000_000d) / 100_000_000d;
    }

    private static double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }
}
