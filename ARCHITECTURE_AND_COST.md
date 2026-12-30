# Kiến Trúc Hệ Thống & Phân Tích Chi Phí - IELTS Speaking AI Grader

## 1. Tổng quan Kiến trúc (Hybrid Pipeline)
Hệ thống kết hợp **2 tầng xử lý chuyên biệt** để tối ưu cả độ chính xác âm học lẫn chi phí vận hành:

1. **Tầng Audio (Open-source Self-host — Đóng vai trò "Đôi tai"):**
   - **WhisperX (`whisper-large-v3-turbo` / `small.en` INT8) + Wav2Vec2 Forced Alignment:** Nhận diện giọng nói (transcript) kèm dấu thời gian chính xác từng mili-giây (`ms`), tính tốc độ nói (`WPM`) và đo các khoảng ngắt nghỉ (`pauses`).
   - **ONNX INT8 Phoneme Model (`vksbhandary/pronunciation-en` - XLSR-53):** Chấm điểm phát âm từng âm vị (Goodness of Pronunciation - GOP) trên thang 0–100, phát hiện từ sai âm cuối hoặc sai nguyên âm/phụ âm.
   - *Giấy phép:* MIT / Apache-2.0 / BSD (an toàn thương mại hóa, không dính AGPL).

2. **Tầng Chấm Điểm & Sửa Bài (Paid LLM API — Đóng vai trò "Giám khảo"):**
   - **DeepSeek API (`deepseek-chat` / V4.1 Flash):** Nhận JSON gọn nhẹ gồm `transcript`, `audio_metrics` và `mispronounced_words` kết hợp System Prompt cố định chứa IELTS Band Descriptors.
   - Chấm 4 tiêu chí (FC, LR, GRA, PR), tính điểm Overall theo quy tắc làm tròn IELTS, giải thích lỗi ngữ pháp/từ vựng bằng tiếng Việt và viết lại Sample Answer nâng 1.0–1.5 band.

---

## 2. Yêu cầu Phần cứng & Chi phí Vận hành

### Giai đoạn Local (Phát triển & Test)
- **Apple Silicon Mac (M1/M2/M3/M4):** RAM 16GB (tối thiểu 8GB). Xử lý bài nói 2 phút mất **3 – 6 giây**.
- **Windows / Linux CPU:** Intel Core i5 (gen 10+) hoặc Ryzen 5 (4000+) hỗ trợ AVX2, RAM 16GB. Xử lý bài nói 2 phút mất **8 – 15 giây**.
- **GPU (Tùy chọn):** NVIDIA VRAM >= 4GB giảm thời gian xuống **1 – 2 giây**.

### Giai đoạn Production (Mô hình Freemium)
| Thành phần | Giải pháp | Chi phí ước tính (1.000 lượt chấm/tháng) |
| :--- | :--- | :--- |
| **Tầng Audio (Tự host)** | VPS CPU (4 vCPU, 8GB RAM) hoặc Serverless GPU (RunPod/Modal) | **~20.000 VNĐ/tháng** (Serverless) hoặc **~380.000 – 600.000 VNĐ/tháng** (VPS cố định) |
| **Tầng LLM (DeepSeek API)** | Bật Context Caching cho System Prompt cố định (~780 tokens) | **~15.000 – 35.000 VNĐ/tháng** (~20–30 VNĐ/bài) |
| **Storage & Queue** | Cloudflare R2 (Free 10GB) + Redis | **0 – 100.000 VNĐ/tháng** |

---

## 3. Luồng Xử Lý Bất Đồng Bộ (Async Queue)
1. **Frontend** gửi file audio (`POST /api/v1/speaking/submit`).
2. **Spring Boot Backend** dùng `ffprobe` đo thời lượng thực tế -> kiểm tra và trừ lượt nguyên tử (Atomic Quota) -> upload file lên MinIO/S3 -> đẩy message vào `speaking_jobs_queue` (Redis) -> trả về ngay `HTTP 202 Accepted` kèm `job_id`.
3. **Python AI Worker** lắng nghe Redis (`BRPOP`), tải audio từ S3/MinIO, chạy `WhisperX + ONNX`, gọi `DeepSeek API` và lưu kết quả vào `job_status:{job_id}`.
4. **Frontend** polling `GET /api/v1/speaking/status/{job_id}` mỗi 2 giây để hiển thị tiến độ và kết quả.
