-- R__seed_test_data.sql — idempotent test seed data (local development only).
--
-- Loaded only when Flyway is pointed at both migration and seed locations:
--   APP_SEED_LOCATIONS=classpath:db/migration,classpath:db/seed
-- (see application.yml; default runs only load classpath:db/migration).
--
-- Flyway re-applies a repeatable migration when its checksum changes, so every
-- insert uses ON CONFLICT DO NOTHING to stay idempotent.

-- ---------------------------------------------------------------------------
-- Test users
--   admin@test.ielts  : ADMIN role (for /api/v1/admin/**)
--   pro@test.ielts    : PRO_MONTHLY plan, 30 paid credits
--   free@test.ielts   : FREE with active 3-day trial, today's quota partially used
--   banned@test.ielts : banned user (JWT revocation check)
-- ---------------------------------------------------------------------------
INSERT INTO users (id, email, google_sub_id, role, is_banned, plan_type, plan_expires_at,
                   paid_credits, trial_ends_at, device_fingerprint, signup_ip)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'admin@test.ielts', 'google-sub-admin', 'ADMIN', FALSE,
     'FREE', NULL, 0, NOW() + INTERVAL '3 days', 'fp-admin', '127.0.0.1'),
    ('22222222-2222-2222-2222-222222222222', 'pro@test.ielts', 'google-sub-pro', 'USER', FALSE,
     'PRO_MONTHLY', NOW() + INTERVAL '30 days', 30, NOW() + INTERVAL '3 days', 'fp-pro', '127.0.0.1'),
    ('33333333-3333-3333-3333-333333333333', 'free@test.ielts', 'google-sub-free', 'USER', FALSE,
     'FREE', NULL, 0, NOW() + INTERVAL '3 days', 'fp-free', '127.0.0.1'),
    ('44444444-4444-4444-4444-444444444444', 'banned@test.ielts', 'google-sub-banned', 'USER', TRUE,
     'FREE', NULL, 0, NOW() + INTERVAL '3 days', 'fp-banned', '127.0.0.1')
ON CONFLICT (id) DO NOTHING;

-- Today's free quota for the free user: 1 of 3 gradings used (Vietnam date).
INSERT INTO daily_usage_quotas (user_id, usage_date, free_used_count, free_seconds_used)
VALUES ('33333333-3333-3333-3333-333333333333', (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, 1, 42)
ON CONFLICT (user_id, usage_date) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Test speaking submissions (for GET /api/v1/speaking/history)
-- ---------------------------------------------------------------------------
INSERT INTO speaking_submissions (id, user_id, ielts_part, question_text, audio_storage_key,
                                  duration_seconds, quota_source, is_refunded, status,
                                  overall_band, result_json)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '33333333-3333-3333-3333-333333333333',
     'Part 1', 'Do you like music?', 'submissions/test/part1.mp3', 42, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":6.5,"grammatical_range_accuracy":6.0,"pronunciation":7.0,"overall":6.5},"detailed_feedback":{"fluency_coherence":{"strengths":["Tốc độ nói tự nhiên","Có dấu hiệu chuyển ý rõ ràng"],"weaknesses":["Còn vài khoảng ngừng ngắn"],"actionable_tip":"Hãy nói trôi chảy hơn ở đầu câu trả lời."},"lexical_resource":{"strengths":["Dùng từ vựng chủ đề tốt"],"weaknesses":["Một vài từ còn đơn giản"],"upgraded_vocabulary":[{"original":"very good","suggested":"excellent","context_explanation":"Từ mạnh hơn để mô tả chất lượng."}]},"grammatical_range_accuracy":{"strengths":["Câu ngắn gọn, dễ hiểu"],"weaknesses":["Thiếu thì hiện tại hoàn thành"],"grammar_corrections":[{"original_sentence":"I listen music every day","corrected_sentence":"I listen to music every day","explanation":"Cần giới từ to sau động từ listen."}]},"pronunciation":{"summary":"Phát âm khá rõ, cần luyện trọng âm và âm cuối.","priority_words_to_practice":[{"word":"relax","ipa":"/rɪˈlæks/","issue":"Thiếu âm /k/ cuối."},{"word":"chance","ipa":"/tʃæns/","issue":"Âm /æ/ chưa rõ."}]}},"sample_answer":{"target_band":7.5,"content":"Yes, definitely. I really enjoy listening to music every day — it helps me relax after a long day."}},"acoustic_details":{"transcript":"I really enjoy listening to music every day because it helps me relax and take my mind off things.","metrics":{"duration_seconds":42,"wpm":128,"total_pauses_over_1s":2,"longest_pause_seconds":1.6,"average_pronunciation_score":82.4,"mispronounced_words":[{"word":"relax","score":58.0,"ipa":"/rɪˈlæks/","detected_phonemes":"expected: [R IH0 L AE1 K S] -> heard: [R IH0 L AE1]"},{"word":"chance","score":61.0,"ipa":"/tʃæns/","detected_phonemes":"expected: [CH AE1 N S] -> heard: [CH AE1 N]"}]}}}'::jsonb),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '22222222-2222-2222-2222-222222222222',
     'Part 2', 'Describe a place you would like to visit.', 'submissions/test/part2.mp3', 95,
     'PRO_SUB', FALSE, 'PENDING', NULL, NULL),
    ('cccccccc-cccc-cccc-cccc-cccccccccccc', '33333333-3333-3333-3333-333333333333',
     'Part 1', 'What do you do in your free time?', 'submissions/test/part3.mp3', 38,
     'PAID_CREDIT', TRUE, 'FAILED', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

-- Dated history rows for demoing the heatmap / streak on the dashboard.
-- created_at is set relative to now so the calendar always looks populated.
INSERT INTO speaking_submissions (id, user_id, ielts_part, question_text, audio_storage_key,
                                  duration_seconds, quota_source, is_refunded, status,
                                  overall_band, result_json, created_at)
VALUES
    ('d0000001-1111-1111-1111-000000000001', '33333333-3333-3333-3333-333333333333',
     'Part 1', 'Describe your hometown.', 'submissions/test/demo-01.mp3', 40, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.0,
     '{"grading":{"scores":{"fluency_coherence":6.0,"lexical_resource":6.0,"grammatical_range_accuracy":5.5,"pronunciation":6.5,"overall":6.0},"sample_answer":{"target_band":7.0,"content":"Sample answer."}},"acoustic_details":{"transcript":"My hometown is a small city near the sea.","metrics":{"wpm":120,"average_pronunciation_score":78.0}}}'::jsonb,
     NOW() - INTERVAL '1 day'),
    ('d0000002-1111-1111-1111-000000000002', '33333333-3333-3333-3333-333333333333',
     'Part 2', 'Describe a book you enjoyed reading.', 'submissions/test/demo-02.mp3', 90, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":7.0,"grammatical_range_accuracy":6.5,"pronunciation":6.0,"overall":6.5},"sample_answer":{"target_band":7.5,"content":"Sample answer."}},"acoustic_details":{"transcript":"The book I enjoyed most was about a journey.","metrics":{"wpm":132,"average_pronunciation_score":80.0}}}'::jsonb,
     NOW() - INTERVAL '2 day'),
    ('d0000003-1111-1111-1111-000000000003', '33333333-3333-3333-3333-333333333333',
     'Part 3', 'Why do people like travelling?', 'submissions/test/demo-03.mp3', 55, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":6.5,"grammatical_range_accuracy":6.0,"pronunciation":6.5,"overall":6.5},"sample_answer":{"target_band":7.5,"content":"Sample answer."}},"acoustic_details":{"transcript":"People travel because they want to see new places.","metrics":{"wpm":126,"average_pronunciation_score":81.0}}}'::jsonb,
     NOW() - INTERVAL '4 day'),
    ('d0000004-1111-1111-1111-000000000004', '33333333-3333-3333-3333-333333333333',
     'Part 1', 'Do you prefer tea or coffee?', 'submissions/test/demo-04.mp3', 35, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.0,
     '{"grading":{"scores":{"fluency_coherence":6.0,"lexical_resource":6.0,"grammatical_range_accuracy":6.0,"pronunciation":6.0,"overall":6.0},"sample_answer":{"target_band":7.0,"content":"Sample answer."}},"acoustic_details":{"transcript":"I prefer tea in the morning.","metrics":{"wpm":118,"average_pronunciation_score":79.0}}}'::jsonb,
     NOW() - INTERVAL '5 day'),
    ('d0000005-1111-1111-1111-000000000005', '33333333-3333-3333-3333-333333333333',
     'Part 2', 'Describe a skill you would like to learn.', 'submissions/test/demo-05.mp3', 88, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":6.5,"grammatical_range_accuracy":6.5,"pronunciation":6.0,"overall":6.5},"sample_answer":{"target_band":7.5,"content":"Sample answer."}},"acoustic_details":{"transcript":"I would like to learn how to play the guitar.","metrics":{"wpm":125,"average_pronunciation_score":82.0}}}'::jsonb,
     NOW() - INTERVAL '8 day'),
    ('d0000006-1111-1111-1111-000000000006', '33333333-3333-3333-3333-333333333333',
     'Part 1', 'What is your favourite season?', 'submissions/test/demo-06.mp3', 33, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.0,
     '{"grading":{"scores":{"fluency_coherence":6.0,"lexical_resource":6.0,"grammatical_range_accuracy":6.0,"pronunciation":6.5,"overall":6.0},"sample_answer":{"target_band":7.0,"content":"Sample answer."}},"acoustic_details":{"transcript":"My favourite season is autumn.","metrics":{"wpm":115,"average_pronunciation_score":80.5}}}'::jsonb,
     NOW() - INTERVAL '10 day'),
    ('d0000007-1111-1111-1111-000000000007', '33333333-3333-3333-3333-333333333333',
     'Part 3', 'How has technology changed communication?', 'submissions/test/demo-07.mp3', 55, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":7.0,"grammatical_range_accuracy":6.5,"pronunciation":6.5,"overall":6.5},"sample_answer":{"target_band":7.5,"content":"Sample answer."}},"acoustic_details":{"transcript":"Technology has changed how we communicate a lot.","metrics":{"wpm":130,"average_pronunciation_score":83.0}}}'::jsonb,
     NOW() - INTERVAL '12 day'),
    ('d0000008-1111-1111-1111-000000000008', '33333333-3333-3333-3333-333333333333',
     'Part 2', 'Describe a person who is important to you.', 'submissions/test/demo-08.mp3', 84, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.0,
     '{"grading":{"scores":{"fluency_coherence":6.0,"lexical_resource":6.0,"grammatical_range_accuracy":6.0,"pronunciation":6.0,"overall":6.0},"sample_answer":{"target_band":7.0,"content":"Sample answer."}},"acoustic_details":{"transcript":"A person who is important to me is my best friend.","metrics":{"wpm":122,"average_pronunciation_score":78.5}}}'::jsonb,
     NOW() - INTERVAL '15 day'),
    ('d0000009-1111-1111-1111-000000000009', '33333333-3333-3333-3333-333333333333',
     'Part 1', 'What do you usually do on weekends?', 'submissions/test/demo-09.mp3', 30, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":6.5,"grammatical_range_accuracy":6.0,"pronunciation":6.5,"overall":6.5},"sample_answer":{"target_band":7.5,"content":"Sample answer."}},"acoustic_details":{"transcript":"On weekends I usually go out with friends.","metrics":{"wpm":124,"average_pronunciation_score":81.5}}}'::jsonb,
     NOW() - INTERVAL '20 day'),
    ('d0000010-1111-1111-1111-000000000010', '33333333-3333-3333-3333-333333333333',
     'Part 3', 'Are sports important for young people?', 'submissions/test/demo-10.mp3', 52, 'FREE_DAILY', FALSE,
     'COMPLETED', 6.5,
     '{"grading":{"scores":{"fluency_coherence":6.5,"lexical_resource":6.5,"grammatical_range_accuracy":6.5,"pronunciation":6.5,"overall":6.5},"sample_answer":{"target_band":7.5,"content":"Sample answer."}},"acoustic_details":{"transcript":"Sports are very important for young people.","metrics":{"wpm":127,"average_pronunciation_score":82.0}}}'::jsonb,
     NOW() - INTERVAL '25 day')
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Test payment orders
-- ---------------------------------------------------------------------------
INSERT INTO payment_orders (id, order_code, user_id, package_code, amount_vnd, status,
                            gateway_tx_id, paid_at)
VALUES
    ('dddddddd-dddd-dddd-dddd-dddddddddddd', 10000001, '22222222-2222-2222-2222-222222222222',
     'CREDIT_30', 129000, 'PAID', 'sepay-seed-001', NOW()),
    ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', 10000002, '33333333-3333-3333-3333-333333333333',
     'CREDIT_10', 49000, 'PENDING', NULL, NULL)
ON CONFLICT (id) DO NOTHING;
