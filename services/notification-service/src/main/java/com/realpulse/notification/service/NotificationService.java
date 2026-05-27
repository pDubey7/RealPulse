package com.realpulse.notification.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

/**
 * Keeps a capped Redis list of the most recent dispatched alerts so newly
 * connected clients can render history immediately.
 */
@Service
public class NotificationService {

    private final StringRedisTemplate redis;
    private final ObjectMapper mapper;
    private final String key;
    private final long max;

    public NotificationService(StringRedisTemplate redis, ObjectMapper mapper,
                               @Value("${realpulse.recent-alerts-key}") String key,
                               @Value("${realpulse.recent-alerts-max}") long max) {
        this.redis = redis;
        this.mapper = mapper;
        this.key = key;
        this.max = max;
    }

    public void recordAlert(String json) {
        redis.opsForList().leftPush(key, json);
        redis.opsForList().trim(key, 0, max - 1);
    }

    public List<Object> recent(int limit) {
        int capped = Math.max(1, Math.min(limit, (int) max));
        List<String> raw = redis.opsForList().range(key, 0, capped - 1);
        List<Object> out = new ArrayList<>();
        if (raw == null) {
            return out;
        }
        for (String s : raw) {
            try {
                out.add(mapper.readValue(s, Object.class));
            } catch (Exception ignored) {
                // skip malformed entries
            }
        }
        return out;
    }
}
