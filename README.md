# IELTS Speaking AI Grader - Full Project Package

## Cấu trúc thư mục
- `docker-compose.yml` & `.env.example`: Hạ tầng chạy local gồm Redis, MinIO (S3) và Python AI Worker.
- `ai-worker/`: Mã nguồn Python chạy WhisperX + ONNX Phoneme (`vksbhandary/pronunciation-en`) và gọi DeepSeek API.
- `backend-springboot/`: Mã nguồn Java Spring Boot (Controller, Service, Repository, SQL Schema) xử lý nộp bài, đo thời lượng bằng `ffprobe`, kiểm soát quota Freemium và đẩy job vào Redis.

## Hướng dẫn chạy nhanh AI Worker trên Local
1. Copy `.env.example` thành `.env` và điền `DEEPSEEK_API_KEY`.
2. Chạy `docker compose up -d --build`.
3. Truy cập MinIO Console tại `http://localhost:9001` (`minioadmin` / `minioadmin123`), upload file `test.mp3` vào bucket `ielts-speaking-audio`.
4. Đẩy job test vào Redis:
   ```bash
   docker exec -it ielts_redis redis-cli LPUSH speaking_jobs_queue '{"job_id":"test-001","ielts_part":"Part 1","question":"Do you like music?","s3_key":"test.mp3"}'
   ```
5. Kiểm tra kết quả:
   ```bash
   docker exec -it ielts_redis redis-cli GET job_status:test-001
   ```
