package com.ielts.speaking.shared.security;

import com.ielts.speaking.identity.entity.UserRole;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static final String SECRET = "test-secret-key-that-is-long-enough-for-hs256-signing";

    private final JwtService jwtService = new JwtService(SECRET, 900, 1209600);

    @Test
    void accessTokenHasCorrectTypeRoleAndSubject() {
        UUID userId = UUID.randomUUID();
        String token = jwtService.generateAccessToken(userId, UserRole.USER);

        Claims claims = jwtService.parseToken(token);
        assertEquals(userId.toString(), claims.getSubject());
        assertEquals("access", claims.get("type", String.class));
        assertEquals("USER", claims.get("role", String.class));
        assertNotNull(claims.getExpiration());
    }

    @Test
    void refreshTokenHasJtiAndRefreshType() {
        UUID userId = UUID.randomUUID();
        String jti = UUID.randomUUID().toString();
        String token = jwtService.generateRefreshToken(userId, jti);

        Claims claims = jwtService.parseToken(token);
        assertEquals(jti, claims.getId());
        assertEquals("refresh", claims.get("type", String.class));
        assertEquals(userId.toString(), claims.getSubject());
    }

    @Test
    void tamperedTokenIsRejected() {
        String token = jwtService.generateAccessToken(UUID.randomUUID(), UserRole.USER);
        String tampered = token.substring(0, token.length() - 2) + "xx";
        assertThrows(Exception.class, () -> jwtService.parseToken(tampered));
    }
}
