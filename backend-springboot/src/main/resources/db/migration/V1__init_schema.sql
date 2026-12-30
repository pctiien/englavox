-- V1: Initial schema for the IELTS Speaking AI grading platform.
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    google_sub_id VARCHAR(255) UNIQUE,
    role VARCHAR(20) NOT NULL DEFAULT 'USER',
    is_banned BOOLEAN NOT NULL DEFAULT FALSE,
    plan_type VARCHAR(20) NOT NULL DEFAULT 'FREE',
    plan_expires_at TIMESTAMP WITH TIME ZONE,
    paid_credits INT NOT NULL DEFAULT 0,
    trial_ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    device_fingerprint VARCHAR(128),
    signup_ip VARCHAR(45),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_users_device_ip ON users(device_fingerprint, signup_ip);

CREATE TABLE daily_usage_quotas (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
    free_used_count INT NOT NULL DEFAULT 0,
    free_seconds_used INT NOT NULL DEFAULT 0,
    UNIQUE (user_id, usage_date)
);

CREATE TABLE speaking_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    ielts_part VARCHAR(10) NOT NULL,
    question_text TEXT NOT NULL,
    audio_storage_key VARCHAR(255) NOT NULL,
    duration_seconds INT NOT NULL,
    quota_source VARCHAR(20) NOT NULL,
    is_refunded BOOLEAN NOT NULL DEFAULT FALSE,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    overall_band DECIMAL(2, 1),
    result_json JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_speaking_submissions_user_created
    ON speaking_submissions (user_id, created_at DESC);

CREATE TABLE payment_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code BIGINT UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    package_code VARCHAR(20) NOT NULL,
    amount_vnd BIGINT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    gateway_tx_id VARCHAR(255) UNIQUE,
    paid_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_payment_orders_user_created
    ON payment_orders (user_id, created_at DESC);
