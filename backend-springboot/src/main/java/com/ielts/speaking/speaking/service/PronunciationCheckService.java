package com.ielts.speaking.speaking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.speaking.dto.PronunciationSubmitResponse;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.Base64;
import java.util.Map;
import java.util.UUID;

/**
 * Handles single-word pronunciation checks used by the pronunciation practice modal.
 *
 * The recording is transient: it is NOT stored in S3. The audio bytes are sent
 * inline (base64) in a short-lived Redis job message and deleted by the worker
 * right after scoring; the per-phoneme result is written to
 * {@code word_check_result:{id}} with a short TTL.
 */
@Service
public class PronunciationCheckService {

    private static final String WORD_CHECK_QUEUE = "word_check_queue";
    private static final String PHRASE_CHECK_QUEUE = "phrase_check_queue";
    private static final String IPA_TEXT_QUEUE = "ipa_text_queue";
    private static final String IPA_RESULT_PREFIX = "ipa_text_result:";
    private static final String RESULT_PREFIX = "word_check_result:";
    private static final int MAX_AUDIO_BYTES = 2 * 1024 * 1024;
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public PronunciationCheckService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper
    ) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    public PronunciationSubmitResponse requestCheck(UUID userId, String word, MultipartFile audioFile) {
        if (word == null || word.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Word is required.");
        }
        if (audioFile == null || audioFile.isEmpty() || audioFile.getSize() > MAX_AUDIO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio file is empty or too large.");
        }
        String cleanWord = word.replaceAll("[^a-zA-Z']", "");
        if (cleanWord.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid word.");
        }

        String checkId = UUID.randomUUID().toString();
        try {
            // Transient: audio travels inline in the queue message, never stored in S3.
            String audioBase64 = Base64.getEncoder().encodeToString(audioFile.getBytes());
            Map<String, Object> payload = Map.of(
                    "check_id", checkId,
                    "word", cleanWord,
                    "audio_base64", audioBase64,
                    "content_type", audioFile.getContentType() == null ? "audio/webm" : audioFile.getContentType()
            );
            redisTemplate.opsForList().leftPush(WORD_CHECK_QUEUE, objectMapper.writeValueAsString(payload));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to queue pronunciation check.", e);
        }
        return new PronunciationSubmitResponse(checkId, "PENDING");
    }

    /**
     * Queue a short-chunk phoneme check. The audio is transient and the worker returns per-word
     * IPA and phoneme scores under the same result prefix as a single-word check.
     */
    public PronunciationSubmitResponse requestPhraseCheck(
            UUID userId,
            String text,
            MultipartFile audioFile
    ) {
        if (text == null || text.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phrase is required.");
        }
        if (audioFile == null || audioFile.isEmpty() || audioFile.getSize() > MAX_AUDIO_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Audio file is empty or too large.");
        }
        String cleanPhrase = text.trim()
                .replaceAll("[^a-zA-Z' ]", " ")
                .replaceAll("\\s+", " ")
                .trim();
        if (cleanPhrase.isBlank() || cleanPhrase.length() > 600 || cleanPhrase.split(" ").length > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Phrase must be 1 to 80 words.");
        }

        String checkId = UUID.randomUUID().toString();
        try {
            String audioBase64 = Base64.getEncoder().encodeToString(audioFile.getBytes());
            Map<String, Object> payload = Map.of(
                    "check_id", checkId,
                    "text", cleanPhrase,
                    "audio_base64", audioBase64,
                    "content_type", audioFile.getContentType() == null ? "audio/webm" : audioFile.getContentType()
            );
            redisTemplate.opsForList().leftPush(PHRASE_CHECK_QUEUE, objectMapper.writeValueAsString(payload));
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to queue phrase check.", e);
        }
        return new PronunciationSubmitResponse(checkId, "PENDING");
    }

    public Map<String, Object> getCheckResult(String checkId) {
        String raw = redisTemplate.opsForValue().get(RESULT_PREFIX + checkId);
        if (raw == null) {
            return Map.of("check_id", checkId, "status", "PENDING");
        }
        try {
            @SuppressWarnings("unchecked")
            Map<String, Object> result = objectMapper.readValue(raw, Map.class);
            result.put("check_id", checkId);
            return result;
        } catch (Exception e) {
            return Map.of("check_id", checkId, "status", "FAILED", "error", "Invalid result payload.");
        }
    }

    /**
     * Compute IPA for arbitrary English text (phrase/word) via the worker's
     * g2p model. The request is queued and the caller polls briefly for the
     * result. Returns an empty IPa when the worker does not answer in time.
     * @param text English phrase
     */
    public String ipaForText(String text) {
        if (text == null || text.isBlank()) return "";
        String reqId = UUID.randomUUID().toString();
        try {
            Map<String, Object> payload = Map.of("id", reqId, "text", text.trim());
            redisTemplate.opsForList().leftPush(IPA_TEXT_QUEUE, objectMapper.writeValueAsString(payload));
            // The worker may be carrying out one long grading request when the
            // IPA lookup arrives, so allow up to 8 seconds (the old 16 x 150 ms
            // budget frequently returned an empty IPA when the queue was busy).
            for (int i = 0; i < 80; i++) {
                String raw = redisTemplate.opsForValue().get(IPA_RESULT_PREFIX + reqId);
                if (raw != null) {
                    try {
                        Map<?, ?> res = objectMapper.readValue(raw, Map.class);
                        if ("COMPLETED".equals(res.get("status"))) {
                            Object ipa = res.get("ipa");
                            return ipa == null ? "" : ipa.toString();
                        }
                        // FAILED: worker gave up — do not keep polling.
                        return "";
                    } catch (Exception parseError) {
                        return "";
                    }
                }
                Thread.sleep(100);
            }
            return "";
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return "";
        } catch (Exception e) {
            return "";
        }
    }
}
