# Thiết Kế Database & Logic Kiểm Soát Gói Freemium

## 1. Quyền lợi & Giới hạn các gói
| Thông số | Gói Free (3 ngày đầu) | Gói Free (Sau 3 ngày) | Gói Pro / Paid Credits |
| :--- | :--- | :--- | :--- |
| **Lượt chấm / ngày** | **3 lượt / ngày** (reset 00:00 giờ VN) | **0 lượt** | Không giới hạn (Pro) hoặc trừ `paid_credits` |
| **Thời lượng tối đa / bài** | **60 giây** (du di 65s) | — | **180 giây** (du di 185s) |

---

## 2. Cơ chế Chống Spam & Gian Lận (Anti-Abuse)
1. **Đăng nhập Google OAuth:** Hạn chế tạo hàng loạt tài khoản bằng email rác 10 phút.
2. **Giới hạn Thiết bị & IP (`device_fingerprint` + `signup_ip`):** Mỗi thiết bị/IP chỉ được kích hoạt gói dùng thử 3 ngày cho tối đa 2 tài khoản. Từ tài khoản thứ 3 trở đi, `trial_ends_at = NOW()`.
3. **Kiểm tra thời lượng thực tế bằng `ffprobe`:** Chặn tuyệt đối các file vượt quá thời lượng cho phép trước khi upload lên Storage hay đẩy vào Queue.
4. **Chống Race Condition khi trừ lượt:** Sử dụng câu lệnh SQL nguyên tử (`UPDATE daily_usage_quotas ... WHERE free_used_count < 3`) kết hợp `@Transactional` của Spring Boot.
5. **Hoàn lượt tự động (Idempotent Refund):** Nếu job gặp lỗi (`FAILED`) ở AI Worker, hệ thống hoàn lại 1 lượt cho user dựa trên cờ `is_refunded = FALSE`.

---

## 3. Database Schema (PostgreSQL)

```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    google_sub_id VARCHAR(255) UNIQUE,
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
```
