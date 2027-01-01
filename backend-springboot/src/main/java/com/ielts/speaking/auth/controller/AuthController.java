package com.ielts.speaking.auth.controller;

import com.ielts.speaking.auth.dto.AuthTokenResponse;
import com.ielts.speaking.auth.dto.GoogleAuthRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import com.ielts.speaking.identity.entity.User;
import com.ielts.speaking.shared.security.JwtService;
import com.ielts.speaking.auth.service.GoogleAuthService;
import com.ielts.speaking.identity.repository.UserRepository;
import io.jsonwebtoken.Claims;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.UUID;

@Tag(name = "Auth", description = "Google OAuth login and JWT session management")
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private static final String REFRESH_COOKIE = "refresh_token";
    private static final String REFRESH_JTI_PREFIX = "refresh_jti:";
    private static final Duration REFRESH_COOKIE_MAX_AGE = Duration.ofDays(14);
    private static final int MAX_TRIAL_ACCOUNTS = 2;
    private static final int TRIAL_DAYS = 3;

    private final GoogleAuthService googleAuthService;
    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final StringRedisTemplate redisTemplate;
    private final boolean cookieSecure;

    public AuthController(
            GoogleAuthService googleAuthService,
            UserRepository userRepository,
            JwtService jwtService,
            StringRedisTemplate redisTemplate,
            @Value("${app.jwt.cookie-secure}") boolean cookieSecure
    ) {
        this.googleAuthService = googleAuthService;
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.redisTemplate = redisTemplate;
        this.cookieSecure = cookieSecure;
    }

    @Operation(summary = "Sign in with Google",
            description = "Verifies a Google ID token, provisions the user with anti-abuse trial rules, "
                    + "returns a 15-minute access token and sets a 14-day HttpOnly refresh cookie.")
    @PostMapping("/google")
    @Transactional
    public ResponseEntity<AuthTokenResponse> googleLogin(
            @RequestBody GoogleAuthRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        GoogleAuthService.GoogleUserInfo info = googleAuthService.verifyIdToken(request.idToken());
        if (!info.emailVerified()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google email is not verified.");
        }

        User user = userRepository.findByGoogleSubId(info.sub())
                .orElseGet(() -> userRepository.findByEmail(info.email())
                        .orElseGet(User::new));

        boolean isNew = user.getId() == null;
        user.setEmail(info.email());
        user.setGoogleSubId(info.sub());

        if (isNew) {
            String fingerprint = request.deviceFingerprint();
            String clientIp = resolveClientIp(httpRequest);
            user.setDeviceFingerprint(fingerprint);
            user.setSignupIp(clientIp);

            long existing = userRepository.countAccountsByDeviceOrIp(fingerprint, clientIp);
            if (existing >= MAX_TRIAL_ACCOUNTS) {
                user.setTrialEndsAt(Instant.now());
            } else {
                user.setTrialEndsAt(Instant.now().plus(Duration.ofDays(TRIAL_DAYS)));
            }
            user = userRepository.save(user);
        }

        if (Boolean.TRUE.equals(user.getIsBanned())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has been suspended.");
        }

        return issueTokens(user, httpResponse);
    }

    @Operation(summary = "Rotate refresh token",
            description = "Consumes the single-use refresh cookie (tracked by jti in Redis) and issues a new "
                    + "access token plus rotated refresh cookie.")
    @PostMapping("/refresh")
    @Transactional
    public ResponseEntity<AuthTokenResponse> refresh(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse
    ) {
        String refreshToken = extractRefreshCookie(httpRequest);
        if (refreshToken == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Missing refresh token.");
        }

        Claims claims;
        try {
            claims = jwtService.parseToken(refreshToken);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token.");
        }
        if (!"refresh".equals(claims.get("type", String.class))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid token type.");
        }

        String jti = claims.getId();
        Boolean deleted = redisTemplate.delete(REFRESH_JTI_PREFIX + jti);
        if (!Boolean.TRUE.equals(deleted)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Refresh token already used or revoked.");
        }

        UUID userId = UUID.fromString(claims.getSubject());
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found."));
        if (Boolean.TRUE.equals(user.getIsBanned())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "This account has been suspended.");
        }

        return issueTokens(user, httpResponse);
    }

    @Operation(summary = "Log out", description = "Revokes the refresh token jti and clears the refresh cookie.")
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
        String refreshToken = extractRefreshCookie(httpRequest);
        if (refreshToken != null) {
            try {
                Claims claims = jwtService.parseToken(refreshToken);
                if (claims.getId() != null) {
                    redisTemplate.delete(REFRESH_JTI_PREFIX + claims.getId());
                }
            } catch (Exception ignored) {
            }
        }
        clearRefreshCookie(httpResponse);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<AuthTokenResponse> issueTokens(User user, HttpServletResponse response) {
        String accessToken = jwtService.generateAccessToken(user.getId(), user.getRole());
        String jti = UUID.randomUUID().toString();
        String refreshToken = jwtService.generateRefreshToken(user.getId(), jti);

        redisTemplate.opsForValue().set(
                REFRESH_JTI_PREFIX + jti,
                user.getId().toString(),
                Duration.ofSeconds(jwtService.getRefreshTokenTtlSeconds())
        );

        Cookie cookie = new Cookie(REFRESH_COOKIE, refreshToken);
        cookie.setHttpOnly(true);
        cookie.setSecure(cookieSecure);
        cookie.setPath("/api/v1/auth");
        cookie.setMaxAge((int) REFRESH_COOKIE_MAX_AGE.toSeconds());
        response.addCookie(cookie);

        return ResponseEntity.ok(new AuthTokenResponse(
                accessToken,
                "Bearer",
                jwtService.getAccessTokenTtlSeconds(),
                user.getRole().name()
        ));
    }

    private void clearRefreshCookie(HttpServletResponse response) {
        Cookie cookie = new Cookie(REFRESH_COOKIE, "");
        cookie.setHttpOnly(true);
        cookie.setSecure(cookieSecure);
        cookie.setPath("/api/v1/auth");
        cookie.setMaxAge(0);
        response.addCookie(cookie);
    }

    private static String extractRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        return Arrays.stream(cookies)
                .filter(c -> REFRESH_COOKIE.equals(c.getName()))
                .map(Cookie::getValue)
                .findFirst()
                .orElse(null);
    }

    private static String resolveClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
