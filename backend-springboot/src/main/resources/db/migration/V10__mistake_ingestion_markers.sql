-- H2.1 follow-up: remember that a completed result has been processed, including results with no
-- structured mistakes. This lets the owner-scoped historical backfill stop retrying empty results.
-- Existing results that already have mistake occurrences are marked as processed.

CREATE TABLE learner_mistake_ingestions (
    submission_id UUID PRIMARY KEY REFERENCES speaking_submissions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ingested_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_learner_mistake_ingestions_user
    ON learner_mistake_ingestions (user_id);

INSERT INTO learner_mistake_ingestions (submission_id, user_id, ingested_at)
SELECT o.submission_id, s.user_id, MAX(o.seen_at)
FROM learner_mistake_occurrences o
JOIN speaking_submissions s ON s.id = o.submission_id
GROUP BY o.submission_id, s.user_id
ON CONFLICT (submission_id) DO NOTHING;
