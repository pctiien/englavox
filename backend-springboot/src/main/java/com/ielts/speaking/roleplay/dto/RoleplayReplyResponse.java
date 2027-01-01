package com.ielts.speaking.roleplay.dto;

/** POST /api/v1/roleplay/reply response. A null limit/remaining means Pro unlimited roleplay. */
public record RoleplayReplyResponse(String reply, Integer daily_limit, Integer remaining_today) {
}
