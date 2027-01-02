-- H2.1: normalized, owner-scoped mistakes derived from completed speaking results.
-- Additive only. The mistake row is deduplicated by (user_id, normalized_key); the
-- occurrence table makes re-processing the same submission idempotent.

CREATE TABLE learner_mistakes (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL,
    normalized_key VARCHAR(128) NOT NULL,
    title VARCHAR(255) NOT NULL,
    explanation TEXT,
    source_submission_id UUID NOT NULL REFERENCES speaking_submissions(id) ON DELETE CASCADE,
    source_question TEXT NOT NULL,
    source_part VARCHAR(10) NOT NULL,
    evidence JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurrences INT NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    first_seen_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ NOT NULL,
    resolved_at TIMESTAMPTZ,
    ignored_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_learner_mistakes_user_key UNIQUE (user_id, normalized_key),
    CONSTRAINT chk_learner_mistakes_type
        CHECK (type IN ('PRONUNCIATION', 'GRAMMAR', 'VOCABULARY')),
    CONSTRAINT chk_learner_mistakes_status
        CHECK (status IN ('OPEN', 'RESOLVED', 'IGNORED'))
);

CREATE INDEX idx_learner_mistakes_user_last_seen
    ON learner_mistakes (user_id, last_seen_at DESC);

CREATE INDEX idx_learner_mistakes_user_status
    ON learner_mistakes (user_id, status);

CREATE TABLE learner_mistake_occurrences (
    id BIGSERIAL PRIMARY KEY,
    mistake_id UUID NOT NULL REFERENCES learner_mistakes(id) ON DELETE CASCADE,
    submission_id UUID NOT NULL REFERENCES speaking_submissions(id) ON DELETE CASCADE,
    seen_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_learner_mistake_occurrences UNIQUE (mistake_id, submission_id)
);

CREATE INDEX idx_learner_mistake_occurrences_submission
    ON learner_mistake_occurrences (submission_id);
