package com.teenpatticlub.service;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class RateLimiterService {
    private final Map<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    public void checkLimit(String key, int maxRequests, long windowSeconds) {
        long now = Instant.now().toEpochMilli();
        long cutoff = now - (windowSeconds * 1000L);
        Deque<Long> timestamps = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (timestamps) {
            while (!timestamps.isEmpty() && timestamps.peekFirst() < cutoff) {
                timestamps.pollFirst();
            }
            if (timestamps.size() >= maxRequests) {
                throw new IllegalStateException("Too many requests. Please wait a few seconds before trying again.");
            }
            timestamps.addLast(now);
        }
    }
}
