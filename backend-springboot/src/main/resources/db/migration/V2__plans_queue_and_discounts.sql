-- V2: subscription plan queue (week/month/year) and flexible discount engine.

-- One queue entry per purchased package (in purchase order). The first ACTIVE row
-- (current time inside [starts_at, ends_at)) is the plan currently in effect; the
-- user's plan_type/plan_expires_at columns are kept in sync with that row.
CREATE TABLE user_plan_queue (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    package_code VARCHAR(20) NOT NULL,
    order_id UUID REFERENCES payment_orders(id),
    status VARCHAR(20) NOT NULL DEFAULT 'QUEUED',
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ends_at TIMESTAMP WITH TIME ZONE NOT NULL,
    activated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_user_plan_queue_user_start ON user_plan_queue (user_id, starts_at);

-- Flexible discounts configured from the admin API. A discount may target one
-- package or all packages; it is active when enabled and now is inside
-- [starts_at, ends_at) and (max_uses is null or used_count < max_uses).
CREATE TABLE discounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    discount_type VARCHAR(20) NOT NULL,          -- PERCENT | AMOUNT
    discount_value BIGINT NOT NULL,              -- percent (1..100) or amount in VND
    package_code VARCHAR(20),                    -- NULL = all packages
    code VARCHAR(64),                            -- optional coupon code (uppercase)
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    starts_at TIMESTAMP WITH TIME ZONE,
    ends_at TIMESTAMP WITH TIME ZONE,
    max_uses INT,
    used_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_discounts_enabled_package ON discounts (enabled, package_code, starts_at, ends_at);

-- Store the applied discount on each order so the price shown at checkout is the
-- price charged and can be audited later.
ALTER TABLE payment_orders ADD COLUMN discount_id UUID REFERENCES discounts(id);
ALTER TABLE payment_orders ADD COLUMN discount_vnd BIGINT NOT NULL DEFAULT 0;
