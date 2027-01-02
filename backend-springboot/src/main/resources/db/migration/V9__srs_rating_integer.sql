-- H2.5 follow-up: rating fields are Java Integer in the entities and are validated to 1..4 by
-- the scheduler plus CHECK constraints, so store them as INTEGER in both scheduler tables.

ALTER TABLE flashcard_reviews
    ALTER COLUMN last_rating TYPE INTEGER;

ALTER TABLE mistake_reviews
    ALTER COLUMN last_rating TYPE INTEGER;

ALTER TABLE srs_review_logs
    ALTER COLUMN rating TYPE INTEGER;
