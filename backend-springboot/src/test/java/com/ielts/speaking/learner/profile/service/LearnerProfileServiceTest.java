package com.ielts.speaking.learner.profile.service;

import com.ielts.speaking.learner.profile.dto.LearnerProfileResponse;
import com.ielts.speaking.learner.profile.dto.LearnerProfileUpdateRequest;
import com.ielts.speaking.learner.profile.entity.LearnerProfile;
import com.ielts.speaking.learner.profile.repository.LearnerProfileRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class LearnerProfileServiceTest {

    private static final UUID USER_ID = UUID.fromString("33333333-3333-3333-3333-333333333333");
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private LearnerProfileRepository repository;
    private LearnerProfileService service;

    @BeforeEach
    void setUp() {
        repository = Mockito.mock(LearnerProfileRepository.class);
        service = new LearnerProfileService(repository);
        when(repository.save(any(LearnerProfile.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void returnsDefaultsWhenProfileDoesNotExist() {
        when(repository.findById(USER_ID)).thenReturn(Optional.empty());

        LearnerProfileResponse response = service.getProfile(USER_ID);

        assertEquals(USER_ID, response.user_id());
        assertEquals(10, response.daily_minutes());
        assertEquals("Asia/Ho_Chi_Minh", response.timezone());
        assertEquals("NOT_STARTED", response.onboarding_status());
        assertNull(response.target_band());
        assertNull(response.exam_date());
        assertNull(response.created_at());
    }

    @Test
    void updateCreatesAndReturnsProfile() {
        when(repository.findById(USER_ID)).thenReturn(Optional.empty());
        LocalDate examDate = LocalDate.now(ZONE).plusDays(30);

        LearnerProfileResponse response = service.updateProfile(USER_ID,
                new LearnerProfileUpdateRequest(
                        new BigDecimal("6.5"), examDate, 15, "Asia/Ho_Chi_Minh", "IN_PROGRESS"));

        assertEquals(USER_ID, response.user_id());
        assertEquals(new BigDecimal("6.5"), response.target_band());
        assertEquals(examDate, response.exam_date());
        assertEquals(15, response.daily_minutes());
        assertEquals("IN_PROGRESS", response.onboarding_status());
        verify(repository).save(any(LearnerProfile.class));
    }

    @Test
    void rejectsInvalidTargetBandTimezoneAndPastExamDate() {
        ResponseStatusException badBand = assertThrows(ResponseStatusException.class,
                () -> service.updateProfile(USER_ID,
                        new LearnerProfileUpdateRequest(
                                new BigDecimal("7.2"), null, 10, "Asia/Ho_Chi_Minh", "NOT_STARTED")));
        assertEquals(HttpStatus.BAD_REQUEST, badBand.getStatusCode());

        ResponseStatusException badZone = assertThrows(ResponseStatusException.class,
                () -> service.updateProfile(USER_ID,
                        new LearnerProfileUpdateRequest(
                                new BigDecimal("7.0"), null, 10, "Mars/Olympus", "NOT_STARTED")));
        assertEquals(HttpStatus.BAD_REQUEST, badZone.getStatusCode());

        ResponseStatusException pastDate = assertThrows(ResponseStatusException.class,
                () -> service.updateProfile(USER_ID,
                        new LearnerProfileUpdateRequest(
                                new BigDecimal("7.0"), LocalDate.now(ZONE).minusDays(1), 10,
                                "Asia/Ho_Chi_Minh", "NOT_STARTED")));
        assertEquals(HttpStatus.BAD_REQUEST, pastDate.getStatusCode());
    }
}
