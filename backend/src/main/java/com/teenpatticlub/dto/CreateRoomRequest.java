package com.teenpatticlub.dto;

import jakarta.validation.constraints.*;

public record CreateRoomRequest(
        @NotBlank @Size(min = 1, max = 20) String playerName,
        @Size(max = 16) String avatar,
        @NotBlank @Size(min = 2, max = 32) String roomName,
        @Min(2) @Max(8) Integer minPlayers,
        @Min(2) @Max(8) Integer maxPlayers,
        @Min(100) @Max(1_000_000) Long startingTokens,
        @Min(5) @Max(10_000) Long bootAmount,
        @Min(40) @Max(500_000) Long maxChaal,
        @Min(200) @Max(5_000_000) Long potLimit,
        Boolean allowSelfTopUp,
        Boolean botsEnabled,
        Boolean privateRoom
) {}
