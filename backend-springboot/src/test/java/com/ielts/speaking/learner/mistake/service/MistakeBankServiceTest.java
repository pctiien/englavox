package com.ielts.speaking.learner.mistake.service;

import com.ielts.speaking.learner.mistake.dto.MistakeListResponse;
import com.ielts.speaking.learner.mistake.dto.MistakeResponse;
import com.ielts.speaking.learner.mistake.dto.UpdateMistakeStatusRequest;
import com.ielts.speaking.learner.mistake.entity.Mistake;
import com.ielts.speaking.learner.mistake.entity.MistakeStatus;
import com.ielts.speaking.learner.mistake.entity.MistakeType;
import com.ielts.speaking.learner.mistake.repository.MistakeRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class MistakeBankServiceTest {

    private static final Instant NOW = Instant.now();
    private static final UUID USER = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final UUID OTHER_USER = UUID.fromString("44444444-4444-4444-4444-444444444444");

    private MistakeRepository repository;
    private MistakeBankService service;

    @BeforeEach
    void setUp() {
        repository = Mockito.mock(MistakeRepository.class);
        service = new MistakeBankService(repository);
    }

    @Test
    void defaultsToOpenItemsNewestFirstWithWholeAccountCounts() {
        Mistake older = mistake(MistakeType.PRONUNCIATION, "pronunciation:think", MistakeStatus.OPEN, NOW.minusSeconds(60));
        Mistake newer = mistake(MistakeType.GRAMMAR, "grammar:tense", MistakeStatus.OPEN, NOW);
        Mistake resolved = mistake(MistakeType.VOCABULARY, "vocab:interesting", MistakeStatus.RESOLVED, NOW);
        Mistake ignored = mistake(MistakeType.GRAMMAR, "grammar:article", MistakeStatus.IGNORED, NOW);
        when(repository.findByUserIdOrderByLastSeenAtDesc(USER)).thenReturn(List.of(older, resolved, newer, ignored));

        MistakeListResponse response = service.list(USER, null, "open", null, null);

        assertEquals(2, response.items().size());
        assertEquals(newer.getId(), response.items().get(0).id());
        assertEquals(older.getId(), response.items().get(1).id());
        assertEquals(4, response.counts().total());
        assertEquals(2, response.counts().open());
        assertEquals(1, response.counts().resolved());
        assertEquals(1, response.counts().ignored());
        assertEquals("grammar", response.items().get(0).type());
        assertEquals("open", response.items().get(0).status());
        assertNotNull(response.items().get(0).evidence());
    }

    @Test
    void appliesTypeStatusAndDateFiltersToItemsButNotCounts() {
        Mistake inRange = mistake(MistakeType.GRAMMAR, "grammar:tense", MistakeStatus.RESOLVED, NOW.minusSeconds(3600));
        Mistake outOfRange = mistake(MistakeType.GRAMMAR, "grammar:article", MistakeStatus.RESOLVED, NOW.minusSeconds(3600 * 48));
        Mistake otherType = mistake(MistakeType.VOCABULARY, "vocab:interesting", MistakeStatus.RESOLVED, NOW);
        Mistake otherStatus = mistake(MistakeType.GRAMMAR, "grammar:plural", MistakeStatus.OPEN, NOW);
        when(repository.findByUserIdOrderByLastSeenAtDesc(USER)).thenReturn(List.of(otherStatus, otherType, inRange, outOfRange));

        MistakeListResponse response = service.list(USER, "grammar", "resolved",
                NOW.minusSeconds(3600 * 2), NOW);

        assertEquals(List.of(inRange.getId()), response.items().stream().map(MistakeResponse::id).toList());
        assertEquals(4, response.counts().total());
        assertEquals(1, response.counts().open());
        assertEquals(3, response.counts().resolved());

        MistakeListResponse all = service.list(USER, "all", "all", null, null);
        assertEquals(4, all.items().size());
    }

    @Test
    void rejectsInvalidFiltersAndReversedRange() {
        ResponseStatusException type = assertThrows(ResponseStatusException.class,
                () -> service.list(USER, "spelling", "open", null, null));
        assertEquals(HttpStatus.BAD_REQUEST, type.getStatusCode());
        ResponseStatusException status = assertThrows(ResponseStatusException.class,
                () -> service.list(USER, null, "deleted", null, null));
        assertEquals(HttpStatus.BAD_REQUEST, status.getStatusCode());
        ResponseStatusException range = assertThrows(ResponseStatusException.class,
                () -> service.list(USER, null, "open", NOW, NOW.minusSeconds(1)));
        assertEquals(HttpStatus.BAD_REQUEST, range.getStatusCode());
    }

    @Test
    void resolveIgnoreAndReopenSetAndClearTimestamps() {
        Mistake mistake = mistake(MistakeType.GRAMMAR, "grammar:tense", MistakeStatus.OPEN, NOW);
        when(repository.findByIdAndUserId(mistake.getId(), USER)).thenReturn(Optional.of(mistake));
        when(repository.save(any(Mistake.class))).thenAnswer(invocation -> invocation.getArgument(0));

        MistakeResponse resolved = service.updateStatus(USER, mistake.getId(), new UpdateMistakeStatusRequest("resolved"));
        assertEquals("resolved", resolved.status());
        assertNotNull(resolved.resolved_at());
        assertNull(resolved.ignored_at());
        assertNotNull(mistake.getUpdatedAt());

        MistakeResponse ignored = service.updateStatus(USER, mistake.getId(), new UpdateMistakeStatusRequest("IGNORED"));
        assertEquals("ignored", ignored.status());
        assertNull(ignored.resolved_at());
        assertNotNull(ignored.ignored_at());

        MistakeResponse reopened = service.updateStatus(USER, mistake.getId(), new UpdateMistakeStatusRequest("open"));
        assertEquals("open", reopened.status());
        assertNull(reopened.resolved_at());
        assertNull(reopened.ignored_at());

        Instant ignoredAt = mistake.getIgnoredAt();
        MistakeResponse idempotent = service.updateStatus(USER, mistake.getId(), new UpdateMistakeStatusRequest("open"));
        assertEquals(ignoredAt, mistake.getIgnoredAt());
        assertEquals("open", idempotent.status());
    }

    @Test
    void statusUpdatesAreOwnerScopedAndRejectUnknownStatus() {
        UUID mistakeId = UUID.randomUUID();
        when(repository.findByIdAndUserId(mistakeId, OTHER_USER)).thenReturn(Optional.empty());

        ResponseStatusException notFound = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(OTHER_USER, mistakeId, new UpdateMistakeStatusRequest("resolved")));
        assertEquals(HttpStatus.NOT_FOUND, notFound.getStatusCode());
        verify(repository, never()).findById(mistakeId);

        ResponseStatusException missing = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(USER, mistakeId, new UpdateMistakeStatusRequest(null)));
        assertEquals(HttpStatus.BAD_REQUEST, missing.getStatusCode());

        ResponseStatusException invalid = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(USER, mistakeId, new UpdateMistakeStatusRequest("deleted")));
        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatusCode());

        Mistake own = mistake(MistakeType.GRAMMAR, "grammar:tense", MistakeStatus.OPEN, NOW);
        when(repository.findByIdAndUserId(own.getId(), USER)).thenReturn(Optional.of(own));
        when(repository.save(any(Mistake.class))).thenAnswer(invocation -> invocation.getArgument(0));
        MistakeResponse response = service.updateStatus(USER, own.getId(), new UpdateMistakeStatusRequest("resolved"));
        assertTrue(response.last_seen_at() != null);
    }

    private static Mistake mistake(MistakeType type, String key, MistakeStatus status, Instant seen) {
        Mistake mistake = new Mistake();
        mistake.setId(UUID.randomUUID());
        mistake.setUserId(USER);
        mistake.setType(type);
        mistake.setNormalizedKey(key);
        mistake.setTitle("Title " + key);
        mistake.setExplanation("Explanation");
        mistake.setSourceSubmissionId(UUID.randomUUID());
        mistake.setSourceQuestion("What do you do in your free time?");
        mistake.setSourcePart("Part 1");
        mistake.setEvidence(new java.util.LinkedHashMap<>(Map.of("word", "think")));
        mistake.setOccurrences(2);
        mistake.setStatus(status);
        mistake.setFirstSeenAt(seen);
        mistake.setLastSeenAt(seen);
        mistake.setCreatedAt(seen);
        mistake.setUpdatedAt(seen);
        return mistake;
    }
}
