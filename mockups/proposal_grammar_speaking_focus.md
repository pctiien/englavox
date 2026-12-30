# Đề xuất: chỉ bắt lỗi ngữ pháp thực sự (nhẹ hơn), gợi ý nâng cấp cả câu ở phần Nhận xét

## Đúng/Sai khi kiểm tra dữ liệu thật

Bạn nói đúng một phần:

1. **Prompt đã yêu cầu "SHORTEST phrase/sentence contains the grammatical error" + "minimal grammatical fix"** (deepseek_grader.py dòng 30), nghĩa là *về lý thuyết* không bắt cả câu.
2. **Nhưng dữ liệu thực tế vẫn bắt cả câu dài** vì:
   - Schema chỉ có 1 field `original_sentence` + `corrected_sentence`: model trả về nguyên câu khi cả câu là 1 lỗi liên kết (vd g0 instudy: 24 từ → 22 từ, g2 instudy 18→21 từ; g0 gram_bad 5 từ→8 từ), và **sẽ tự sửa nhiều lỗi trong 1 câu** thành 1 correction.
   - **Nhiều correction không phải là lỗi ngữ pháp thật** mà là style/vocab/writing:
     - instudy g0: chuyển `have so many new friends` → `make so many new friends` (collocation — thuộc từ vựng), đổi `something very interesting for me` → `find it really interesting` (cách diễn đạt).
     - instudy g1: đổi `in my studying progress` → `with my academic progress` (collocation) — là vocab, không phải grammar.
     - instudy g2: đổi `and also` → `On top of that`, gộp 2 câu bằng `who can teach…` — **nối câu/discourse**, thiên về Writing.
     - gram_bad g3: viết lại câu mở đầu thành `Regarding the question about whether I prefer study or work` — **văn viết trang trọng** (Writing Task 2 opening), không giống Speaking.
     - gram_bad g0: `I still very workable version` → `I still find it a very demanding environment` (đúng là lỗi thiếu động từ, nhưng phần `workable version` → `a very demanding environment` là viết lại cả câu).
3. **Nhận xét strengths/weaknesses cũng thiên Writing**: "Chưa dùng được các cấu trúc phức tạp như điều kiện, bị động, mệnh đề quan hệ nâng cao", "Câu văn nhìn chung", "run-on thiếu dấu câu" — IELTS Speaking không chấm dấu câu thành văn bản.

## Đề xuất sửa (3 phần)

### A. Prompt/DeepSeek (ai-worker/deepseek_grader.py)
- Thêm rule cho Grammar:
  - Chỉ đưa vào `grammar_corrections` **lỗi ngữ pháp thật**: thiếu/sai thì, chia động từ, mạo từ, số ít/nhiều, giới từ đi kèm cấu trúc, trật tự từ sai, thiếu chủ/động từ, mệnh đề không hoàn chỉnh, so sánh sai...
  - **KHÔNG** đưa vào: thay từ đồng nghĩa/collocation nâng cấp (→ `upgraded_vocabulary`), chuyển cách diễn đạt tự nhiên hơn, đổi liên từ cho "mạch lạc", gộp câu bằng relative clause, viết lại câu cho trang trọng/văn viết.
  - `original_sentence` phải là **cụm tối thiểu chứa lỗi** (≤ ~6 từ, nếu được 2–4 từ) — không phải cả câu dài.
  - `corrected_sentence` = sửa tối thiểu đúng lỗi đó, giữ nguyên các từ còn lại; nếu cần gợi ý cải thiện cả câu nói/học thuật hơn, đặt ở **field mới** `improvement_suggestion` (không bắt buộc của đáp án).
- Thêm rule cho strengths/weaknesses GRA: dùng từ ngữ Speaking ("câu nói", "khi nói", "diễn đạt khi nói"), không nhắc "câu văn", "dấu câu", "run-on", "cấu trúc học thuật".
- Thêm schema field `grammar_improvement` (optional): gợi ý 1 cách nói tự nhiên / nâng band cho cả câu (spoken), hiển thị ở tab Nhận xét.
- Sửa rule chung: sample/corrected answer phải nói tự nhiên, không viết văn.

### B. UI (ResultPanel.tsx)
- Card trong tab Sửa ngữ pháp: hiển thị `original_sentence` (đoạn lỗi tối thiểu) → `corrected_sentence` (sửa tối thiểu) + explanation. **Không** đổi kích thước/highlight.
- Ở tab Nhận xét ngữ pháp, dưới Điểm mạnh/Cần cải thiện thêm khối **"Gợi ý phát triển câu (Speaking)"**: hiển thị `grammar_improvement` (nếu có) — ví dụ câu nói hoàn chỉnh hơn, dùng cấu trúc tự nhiên, tránh văn viết.
- Nếu chưa muốn thêm field mới: dùng luôn `sample_answer.content` cho khối này (đã có sẵn) — đơn giản hơn nhưng ít gắn với từng lỗi.

### C. Chấm điểm
- (Tùy chọn) thêm hướng dẫn chấm GRA theo Speaking: không trừ điểm vì câu ngắn/đơn giản nếu tự nhiên, không yêu cầu bị động/điều kiện khi không cần.

## Thiết kế dữ liệu tối thiểu (nếu duyệt A+B)
```ts
grammar_corrections: [{ original_sentence, corrected_sentence, explanation }] // như cũ, chỉ chứa lỗi thật
grammatical_range_accuracy.grammar_improvement?: string[] // gợi ý nâng cấp cả câu cho speaking
```

## Ảnh hưởng
- Prompt: `SYSTEM_PROMPT` vẫn là chuỗi tĩnh (invariant giữ nguyên); cần rebuild worker image.
- UI: thêm khối gợi ý nâng cấp ở tab Nhận xét (không đổi card Sửa).
- Dữ liệu cũ vẫn hiển thị bình thường (absence of new field handled gracefully).
