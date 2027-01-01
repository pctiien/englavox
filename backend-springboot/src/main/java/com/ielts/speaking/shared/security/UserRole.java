package com.ielts.speaking.shared.security;

/**
 * Application-level role names stored in the {@code users.role} column.
 * Spring Security authorities are derived as {@code ROLE_<name()>}.
 */
public enum UserRole {
    USER,
    ADMIN
}
