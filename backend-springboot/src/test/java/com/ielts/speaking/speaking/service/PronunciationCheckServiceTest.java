package com.ielts.speaking.speaking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ielts.speaking.speaking.dto.PronunciationSubmitResponse;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.redis.core.ListOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class PronunciationCheckServiceTest {

    private static final UUID USER = UUID.fromString("33333333-3333-3333-3333-333333333333");

    @Test
    @SuppressWarnings("unchecked")
    void phraseCheckQueuesTheCleanPhraseAndTransientAudio() throws Exception {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        ListOperations<String, String> listOperations = mock(ListOperations.class);
        when(redis.opsForList()).thenReturn(listOperations);
        ObjectMapper mapper = new ObjectMapper();
        PronunciationCheckService service = new PronunciationCheckService(redis, mapper);
        MockMultipartFile audio = new MockMultipartFile(
                "audio", "chunk.webm", "audio/webm", new byte[]{1, 2, 3, 4});

        PronunciationSubmitResponse response = service.requestPhraseCheck(USER, "  I hope, in! ", audio);

        assertNotNull(response.check_id());
        assertEquals("PENDING", response.status());
        ArgumentCaptor<String> payloadCaptor = ArgumentCaptor.forClass(String.class);
        verify(listOperations).leftPush(eq("phrase_check_queue"), payloadCaptor.capture());
        Map<String, Object> payload = mapper.readValue(
                payloadCaptor.getValue(), Map.class);
        assertEquals("I hope in", payload.get("text"));
        assertNotNull(payload.get("audio_base64"));
        assertEquals("audio/webm", payload.get("content_type"));
    }

    @Test
    void phraseCheckRejectsBlankAudioAndTooManyWords() {
        StringRedisTemplate redis = mock(StringRedisTemplate.class);
        PronunciationCheckService service = new PronunciationCheckService(redis, new ObjectMapper());
        MockMultipartFile audio = new MockMultipartFile(
                "audio", "chunk.webm", "audio/webm", new byte[]{1, 2, 3, 4});

        ResponseStatusException blank = assertThrows(
                ResponseStatusException.class,
                () -> service.requestPhraseCheck(USER, " ", audio));
        assertEquals(HttpStatus.BAD_REQUEST, blank.getStatusCode());

        ResponseStatusException tooLong = assertThrows(
                ResponseStatusException.class,
                () -> service.requestPhraseCheck(USER, "one two three four five six seven eight nine", audio));
        assertEquals(HttpStatus.BAD_REQUEST, tooLong.getStatusCode());

        MockMultipartFile emptyAudio = new MockMultipartFile(
                "audio", "chunk.webm", "audio/webm", new byte[0]);
        ResponseStatusException empty = assertThrows(
                ResponseStatusException.class,
                () -> service.requestPhraseCheck(USER, "I hope in", emptyAudio));
        assertEquals(HttpStatus.BAD_REQUEST, empty.getStatusCode());
        verifyNoInteractions(redis);
    }
}
