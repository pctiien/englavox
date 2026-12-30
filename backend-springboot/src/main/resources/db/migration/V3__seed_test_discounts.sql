-- V3: temporary test discounts bringing the listed plan prices down to
-- 1.000đ / 2.000đ / 3.000đ while keeping the catalogue prices (39k/89k/399k).
-- These rows can be edited/disabled/deleted from /api/v1/admin/discounts later.
INSERT INTO discounts (name, discount_type, discount_value, package_code, enabled, starts_at, ends_at)
VALUES
    ('Test giá Tuần', 'AMOUNT', 38000, 'PRO_WEEKLY', TRUE, NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days'),
    ('Test giá Tháng', 'AMOUNT', 87000, 'PRO_MONTHLY', TRUE, NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days'),
    ('Test giá Năm', 'AMOUNT', 396000, 'PRO_YEARLY', TRUE, NOW() - INTERVAL '1 day', NOW() + INTERVAL '365 days')
ON CONFLICT DO NOTHING;
