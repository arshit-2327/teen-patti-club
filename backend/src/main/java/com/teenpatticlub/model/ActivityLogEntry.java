package com.teenpatticlub.model;

import java.time.Instant;

public record ActivityLogEntry(
        String id,
        Instant timestamp,
        String category,
        String message
) {}
