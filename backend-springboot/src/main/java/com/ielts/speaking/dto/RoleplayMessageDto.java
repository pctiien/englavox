package com.ielts.speaking.dto;

/** One chat turn in a Live AI Roleplay request. */
public record RoleplayMessageDto(String role, String content) {
}
