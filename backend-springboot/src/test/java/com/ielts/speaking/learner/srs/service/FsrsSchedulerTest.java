package com.ielts.speaking.learner.srs.service;

import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Reference values come from the FSRS-5 algorithm tests in ts-fsrs at commit
 * 2877a0da6668b6d2f0a1fb08ff8dc418ce936b39 (algorithm.spec.ts and model.spec.ts).
 */
class FsrsSchedulerTest {

    private final FsrsScheduler scheduler = new FsrsScheduler();

    @Test
    void freezesTheFsrs5VersionConfigurationAndDefaultWeights() {
        assertEquals("FSRS-5", FsrsScheduler.VERSION);
        assertEquals(0.9, FsrsScheduler.DESIRED_RETENTION);
        assertTrue(FsrsScheduler.ENABLE_SHORT_TERM);
        assertEquals(19, FsrsScheduler.WEIGHTS.length);
        assertEquals(0.40255, FsrsScheduler.WEIGHTS[0]);
        assertEquals(15.69105, FsrsScheduler.WEIGHTS[3]);
        assertEquals(0.6621, FsrsScheduler.WEIGHTS[18]);
    }

    @Test
    void initializesTheFourRatingsExactlyLikeTheReference() {
        FsrsScheduler.MemoryState again = scheduler.initialState(1);
        FsrsScheduler.MemoryState hard = scheduler.initialState(2);
        FsrsScheduler.MemoryState good = scheduler.initialState(3);
        FsrsScheduler.MemoryState easy = scheduler.initialState(4);

        assertEquals(0.40255, again.stability());
        assertEquals(1.18385, hard.stability());
        assertEquals(3.173, good.stability());
        assertEquals(15.69105, easy.stability());
        assertEquals(7.1949, again.difficulty());
        assertEquals(6.48830527, hard.difficulty());
        assertEquals(5.28243442, good.difficulty());
        assertEquals(3.22450159, easy.difficulty());
    }

    @Test
    void matchesTheReferenceForgettingCurveAndIntervals() {
        assertEquals(0.90306221, scheduler.forgettingCurve(8, 8.2956));
        assertEquals(16, scheduler.nextIntervalDays(new FsrsScheduler.MemoryState(3, 15.69105), 0.9));
        assertEquals(38, scheduler.nextIntervalDays(new FsrsScheduler.MemoryState(3, 15.69105), 0.8));
        assertThrows(IllegalArgumentException.class,
                () -> scheduler.nextIntervalDays(new FsrsScheduler.MemoryState(3, 15.69105), 0));
    }

    @Test
    void matchesTheReferenceMultiReviewProgressionWithShortTermUpdates() {
        MemorySequence sequence = new MemorySequence();
        int[] ratings = {1, 3, 3, 3, 3, 3};
        int[] intervals = {0, 0, 1, 3, 8, 21};
        for (int index = 0; index < ratings.length; index++) {
            sequence.state = scheduler.nextState(sequence.state, intervals[index], ratings[index]);
        }

        assertEquals(48.26549438, sequence.state.stability(), 0.0001);
        assertEquals(7.10441712, sequence.state.difficulty(), 0.0001);
        assertEquals(48, scheduler.nextIntervalDays(sequence.state));
    }

    @Test
    void previewsAllFourRatingsDeterministicallyWithoutMutatingTheState() {
        FsrsScheduler.MemoryState state = new FsrsScheduler.MemoryState(5, 10);
        Map<Integer, Integer> preview = scheduler.previewIntervals(state, 4);

        assertEquals(4, preview.size());
        assertTrue(preview.get(1) >= 1);
        assertTrue(preview.get(2) >= 1);
        assertTrue(preview.get(3) >= 1);
        assertTrue(preview.get(4) >= 1);
        assertEquals(preview, scheduler.previewIntervals(state, 4));
        assertTrue(preview.get(4) >= preview.get(1));
        assertEquals(5, state.difficulty());
        assertEquals(10, state.stability());
    }

    @Test
    void rejectsInvalidInputs() {
        assertThrows(IllegalArgumentException.class, () -> scheduler.initialState(0));
        assertThrows(IllegalArgumentException.class, () -> scheduler.initialState(5));
        assertThrows(IllegalArgumentException.class,
                () -> scheduler.nextState(new FsrsScheduler.MemoryState(5, 10), -1, 3));
        assertThrows(IllegalArgumentException.class,
                () -> scheduler.nextState(new FsrsScheduler.MemoryState(0.5, 10), 1, 3));
        assertThrows(IllegalArgumentException.class,
                () -> scheduler.forgettingCurve(1, 0));
        assertFalse(Double.isNaN(scheduler.nextState(null, 0, 3).stability()));
    }

    private static final class MemorySequence {
        private FsrsScheduler.MemoryState state;
    }
}
