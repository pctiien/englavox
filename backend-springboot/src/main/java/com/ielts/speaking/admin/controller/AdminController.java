package com.ielts.speaking.admin.controller;

import com.ielts.speaking.admin.dto.AdminUserBanResponse;
import com.ielts.speaking.identity.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.UUID;

@Tag(name = "Admin", description = "Administrative user management (requires ROLE_ADMIN)")
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private static final String BAN_KEY_PREFIX = "banned_user:";

    private final UserRepository userRepository;
    private final StringRedisTemplate redisTemplate;

    public AdminController(UserRepository userRepository, StringRedisTemplate redisTemplate) {
        this.userRepository = userRepository;
        this.redisTemplate = redisTemplate;
    }

    @Operation(summary = "Ban a user",
            description = "Sets users.is_banned = true and writes a Redis ban key for instant revocation.")
    @Transactional
    @PostMapping("/users/{userId}/ban")
    public ResponseEntity<AdminUserBanResponse> banUser(@PathVariable UUID userId) {
        if (userRepository.findById(userId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found.");
        }
        userRepository.setBanned(userId, true);
        redisTemplate.opsForValue().set(BAN_KEY_PREFIX + userId, "1", Duration.ofDays(30));
        return ResponseEntity.ok(new AdminUserBanResponse(userId.toString(), true));
    }

    @Operation(summary = "Unban a user",
            description = "Clears users.is_banned and removes the Redis ban key.")
    @Transactional
    @PostMapping("/users/{userId}/unban")
    public ResponseEntity<AdminUserBanResponse> unbanUser(@PathVariable UUID userId) {
        if (userRepository.findById(userId).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found.");
        }
        userRepository.setBanned(userId, false);
        redisTemplate.delete(BAN_KEY_PREFIX + userId);
        return ResponseEntity.ok(new AdminUserBanResponse(userId.toString(), false));
    }
}
