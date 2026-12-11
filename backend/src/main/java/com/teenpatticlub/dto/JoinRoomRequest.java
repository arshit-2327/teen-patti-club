package com.teenpatticlub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record JoinRoomRequest(
        @NotBlank @Size(min = 1, max = 20) String playerName,
        @Size(max = 16) String avatar,
        @Size(max = 12) String roomCode,
        @Size(max = 64) String inviteToken,
        Boolean spectator
) {
    public JoinRoomRequest(String playerName, String avatar, String roomCode, String inviteToken) {
        this(playerName, avatar, roomCode, inviteToken, false);
    }
}
