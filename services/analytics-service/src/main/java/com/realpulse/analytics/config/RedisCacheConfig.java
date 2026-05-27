package com.realpulse.analytics.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;

import java.time.Duration;
import java.util.Map;

@Configuration
public class RedisCacheConfig {

    @Bean
    public RedisCacheManager cacheManager(RedisConnectionFactory connectionFactory) {
        // No polymorphic typing: analytics caches plain Map/List<Map> structures,
        // which deserialize back to LinkedHashMap/ArrayList — exactly the declared
        // return types. (Default typing breaks on Object-valued map entries.)
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());

        GenericJackson2JsonRedisSerializer serializer = new GenericJackson2JsonRedisSerializer(mapper);

        RedisCacheConfiguration base = RedisCacheConfiguration.defaultCacheConfig()
                .disableCachingNullValues()
                .prefixCacheNameWith("realpulse:")
                .serializeValuesWith(RedisSerializationContext.SerializationPair.fromSerializer(serializer));

        // Per-cache TTLs: heatmap=60s, stats=30s, trending=60s
        Map<String, RedisCacheConfiguration> caches = Map.of(
                "analytics:heatmap", base.entryTtl(Duration.ofSeconds(60)),
                "analytics:stats", base.entryTtl(Duration.ofSeconds(30)),
                "analytics:trending", base.entryTtl(Duration.ofSeconds(60)));

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(base.entryTtl(Duration.ofSeconds(30)))
                .withInitialCacheConfigurations(caches)
                .build();
    }
}
