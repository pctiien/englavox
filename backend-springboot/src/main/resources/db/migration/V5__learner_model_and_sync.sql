-- V5: H1a learner model and account sync foundation.
-- Durable learner profile, vocabulary/SRS state, mock sessions, roleplay sessions/messages
-- and versioned learning events. No grading, quota or payment tables are changed here.

CREATE TABLE learner_profiles (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    target_band NUMERIC(2, 1),
    exam_date DATE,
    daily_minutes INT NOT NULL DEFAULT 10,
    timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    onboarding_status VARCHAR(32) NOT NULL DEFAULT 'NOT_STARTED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_learner_profile_target_band
        CHECK (target_band IS NULL OR (target_band >= 4.0 AND target_band <= 9.0)),
    CONSTRAINT chk_learner_profile_daily_minutes
        CHECK (daily_minutes >= 5 AND daily_minutes <= 120),
    CONSTRAINT chk_learner_profile_onboarding
        CHECK (onboarding_status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'))
);

CREATE TABLE vocab_notebooks (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_ref VARCHAR(128),
    name VARCHAR(255) NOT NULL,
    ai_suggested BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_vocab_notebooks_user_client UNIQUE (user_id, client_ref)
);

CREATE INDEX idx_vocab_notebooks_user_created
    ON vocab_notebooks (user_id, created_at);

CREATE TABLE vocab_entries (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    notebook_id UUID NOT NULL REFERENCES vocab_notebooks(id) ON DELETE CASCADE,
    client_ref VARCHAR(128),
    phrase TEXT NOT NULL,
    meaning TEXT,
    ipa TEXT,
    source VARCHAR(20) NOT NULL DEFAULT 'manual',
    question TEXT,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_vocab_entries_user_client UNIQUE (user_id, client_ref)
);

CREATE INDEX idx_vocab_entries_user_created
    ON vocab_entries (user_id, created_at);

CREATE INDEX idx_vocab_entries_notebook
    ON vocab_entries (notebook_id);

CREATE TABLE flashcard_reviews (
    entry_id UUID PRIMARY KEY REFERENCES vocab_entries(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    known INT NOT NULL DEFAULT 0,
    again INT NOT NULL DEFAULT 0,
    streak INT NOT NULL DEFAULT 0,
    last_reviewed_at TIMESTAMPTZ NOT NULL,
    due_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_flashcard_reviews_user_due
    ON flashcard_reviews (user_id, due_at);

CREATE TABLE mock_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_ref VARCHAR(128),
    mode VARCHAR(32) NOT NULL,
    status VARCHAR(20) NOT NULL,
    questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    answers JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT uq_mock_sessions_user_client UNIQUE (user_id, client_ref),
    CONSTRAINT chk_mock_sessions_status CHECK (status IN ('running', 'completed'))
);

CREATE INDEX idx_mock_sessions_user_created
    ON mock_sessions (user_id, created_at DESC);

CREATE TABLE roleplay_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scenario_id VARCHAR(100) NOT NULL,
    scenario_title VARCHAR(255),
    level VARCHAR(10),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    message_count INT NOT NULL DEFAULT 0
);

CREATE INDEX idx_roleplay_sessions_user_started
    ON roleplay_sessions (user_id, started_at DESC);

CREATE TABLE roleplay_messages (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES roleplay_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    seq INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_roleplay_messages_session_seq UNIQUE (session_id, seq),
    CONSTRAINT chk_roleplay_messages_role CHECK (role IN ('user', 'assistant'))
);

CREATE INDEX idx_roleplay_messages_session_seq
    ON roleplay_messages (session_id, seq);

CREATE TABLE learning_events (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_name VARCHAR(80) NOT NULL,
    schema_version INT NOT NULL DEFAULT 1,
    properties JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL,
    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_learning_events_user_name_time
    ON learning_events (user_id, event_name, occurred_at DESC);
