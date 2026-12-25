package example.sangam.catalogue;

import java.time.Duration;

import redis.clients.jedis.ConnectionPoolConfig;
import redis.clients.jedis.DefaultJedisClientConfig;
import redis.clients.jedis.RedisClient;
import redis.clients.jedis.exceptions.JedisException;
import redis.clients.jedis.params.SetParams;

/**
 * {@link CacheStore} on Valkey through Jedis 8.1. A Valkey error counts as a cache error and behaves like a miss
 * (get) or a no-op (set, delete), so the service keeps answering from PostgreSQL while Valkey is down.
 */
public final class ValkeyStore implements CacheStore, AutoCloseable {
    private final RedisClient client;
    private final Stats stats;

    public ValkeyStore(String host, int port, Stats stats) {
        this.stats = stats;
        ConnectionPoolConfig pool = new ConnectionPoolConfig();
        pool.setMaxTotal(64);                       // a burst of 1,000 requests shares 64 connections
        pool.setMaxIdle(64);
        pool.setMaxWait(Duration.ofSeconds(2));
        this.client = RedisClient.builder()
                .hostAndPort(host, port)
                .poolConfig(pool)
                .clientConfig(DefaultJedisClientConfig.builder()
                        .connectionTimeoutMillis(500)
                        .socketTimeoutMillis(1_000)
                        .build())
                .build();
    }

    @Override
    public String get(String key) {
        try {
            return client.get(key);
        } catch (JedisException e) {
            stats.cacheError();
            return null;
        }
    }

    @Override
    public void set(String key, String value, long ttlSeconds) {
        try {
            client.set(key, value, SetParams.setParams().ex(ttlSeconds));
        } catch (JedisException e) {
            stats.cacheError();
        }
    }

    @Override
    public void delete(String key) {
        try {
            client.del(key);
        } catch (JedisException e) {
            stats.cacheError();
        }
    }

    /** True when Valkey answers PING (used once at start-up, for the log line). */
    public boolean ping() {
        try {
            return "PONG".equals(client.ping());
        } catch (JedisException e) {
            return false;
        }
    }

    @Override
    public void close() {
        client.close();
    }
}
