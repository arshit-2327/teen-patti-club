package com.teenpatticlub.model;

public record SideShowRequest(
        String requesterId,
        String requesterName,
        String targetId,
        String targetName
) {}
