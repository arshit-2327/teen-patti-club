package com.teenpatticlub.dto;

public record RoomCredentialsResponse(
        String roomCode,
        String playerId,
        String sessionToken,
        boolean host,
        String inviteToken,
        boolean spectator
) {
    public RoomCredentialsResponse(String roomCode, String playerId, String sessionToken, boolean host, String inviteToken) {
        this(roomCode, playerId, sessionToken, host, inviteToken, false);
    }
}
