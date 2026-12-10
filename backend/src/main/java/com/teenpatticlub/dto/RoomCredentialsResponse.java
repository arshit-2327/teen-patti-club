package com.teenpatticlub.dto;

public record RoomCredentialsResponse(
        String roomCode,
        String playerId,
        String sessionToken,
        boolean host,
        String inviteToken
) {}
