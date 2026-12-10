package com.teenpatticlub.model;

import java.time.Instant;

public record LedgerEntry(
        String id,
        Instant timestamp,
        String type,
        String playerId,
        String playerName,
        long amount,
        String note
) {}
