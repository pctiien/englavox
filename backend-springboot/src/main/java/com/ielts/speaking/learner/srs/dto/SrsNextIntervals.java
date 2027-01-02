package com.ielts.speaking.learner.srs.dto;

/** Next interval in days for each FSRS rating: 1 Again, 2 Hard, 3 Good, 4 Easy. */
public record SrsNextIntervals(
        int again,
        int hard,
        int good,
        int easy
) {
}
