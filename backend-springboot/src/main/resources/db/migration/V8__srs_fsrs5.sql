-- H2.5: FSRS-5 memory state for saved phrases and normalized mistakes.
-- Additive only. Existing flashcard progress (due_at, last_reviewed_at, known, again, streak)
-- is preserved in place; no cards are copied or recreated.

ALTER TABLE flashcard_reviews
    ADD COLUMN scheduler VARCHAR(20) NOT NULL DEFAULT 'FSRS-5',
    ADD COLUMN difficulty DOUBLE PRECISION,
    ADD COLUMN stability DOUBLE PRECISION,
    ADD COLUMN reps INT NOT NULL DEFAULT 0,
    ADD COLUMN lapses INT NOT NULL DEFAULT 0,
    ADD COLUMN last_rating SMALLINT,
    ADD COLUMN elapsed_days INT;

ALTER TABLE flashcard_reviews
    ADD CONSTRAINT chk_flashcard_reviews_last_rating
        CHECK (last_rating IS NULL OR last_rating BETWEEN 1 AND 4);

-- Convert each existing 1/3/7-day row without resetting it:
--  * stability is the scheduled interval in days, so reviewing on the existing due date keeps
--    the same interval under the 0.9 target retention;
--  * difficulty is derived from the historical again ratio (fewer failures = easier);
--  * reps/lapses keep the historical totals, and known/again/streak/due_at stay unchanged;
--  * the last rating is unknown, so it is left NULL rather than invented.
UPDATE flashcard_reviews
SET scheduler = 'FSRS-5',
    reps = known + again,
    lapses = again,
    stability = LEAST(
        36500,
        GREATEST(0.01, GREATEST(1, ROUND(EXTRACT(EPOCH FROM (due_at - last_reviewed_at)) / 86400)))
    ),
    difficulty = LEAST(
        10,
        GREATEST(1, 4 + 6.0 * again / GREATEST(known + again, 1))
    ),
    elapsed_days = GREATEST(
        0,
        ROUND(EXTRACT(EPOCH FROM (due_at - last_reviewed_at)) / 86400)
    )::int
WHERE stability IS NULL;

CREATE TABLE mistake_reviews (
    mistake_id UUID PRIMARY KEY REFERENCES learner_mistakes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scheduler VARCHAR(20) NOT NULL DEFAULT 'FSRS-5',
    difficulty DOUBLE PRECISION NOT NULL,
    stability DOUBLE PRECISION NOT NULL,
    reps INT NOT NULL DEFAULT 0,
    lapses INT NOT NULL DEFAULT 0,
    last_rating SMALLINT NOT NULL,
    last_reviewed_at TIMESTAMPTZ NOT NULL,
    due_at TIMESTAMPTZ NOT NULL,
    elapsed_days INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_mistake_reviews_rating CHECK (last_rating BETWEEN 1 AND 4),
    CONSTRAINT chk_mistake_reviews_difficulty CHECK (difficulty >= 1 AND difficulty <= 10),
    CONSTRAINT chk_mistake_reviews_stability CHECK (stability >= 0.01 AND stability <= 36500)
);

CREATE INDEX idx_mistake_reviews_user_due
    ON mistake_reviews (user_id, due_at);

-- Append-only audit of accepted ratings. card_id is intentionally polymorphic and opaque; it
-- carries no question text, transcript, audio URL or other personal data.
CREATE TABLE srs_review_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    card_type VARCHAR(20) NOT NULL,
    card_id UUID NOT NULL,
    scheduler VARCHAR(20) NOT NULL,
    rating SMALLINT NOT NULL,
    elapsed_days INT NOT NULL,
    previous_difficulty DOUBLE PRECISION,
    previous_stability DOUBLE PRECISION,
    difficulty DOUBLE PRECISION NOT NULL,
    stability DOUBLE PRECISION NOT NULL,
    next_interval_days INT NOT NULL,
    reviewed_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT chk_srs_review_logs_card_type CHECK (card_type IN ('MISTAKE', 'PHRASE')),
    CONSTRAINT chk_srs_review_logs_rating CHECK (rating BETWEEN 1 AND 4)
);

CREATE INDEX idx_srs_review_logs_user_reviewed
    ON srs_review_logs (user_id, reviewed_at DESC);
