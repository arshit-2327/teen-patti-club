package com.teenpatticlub.model;

import com.teenpatticlub.engine.HandEvaluation;

public record WinnerInfo(
        String playerId,
        String playerName,
        long amount,
        HandEvaluation hand
) {}
