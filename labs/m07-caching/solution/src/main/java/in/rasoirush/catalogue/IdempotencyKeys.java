package in.rasoirush.catalogue;

import java.time.Duration;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.types.Expiration;
import org.springframework.stereotype.Component;

/**
 * Idempotency keys in Redis (lessons 4.5 and 7.4). The first request with a key claims it with
 * SET ... NX PX, in one command, for 24 hours; a retry finds the stored response and replays it.
 * A key reused for a different request is refused, and a retry during the first request waits.
 * Redis is the fast path only: allkeys-lru may evict a key, and the unique idempotency_key column
 * of price_adjustment is the record that decides when Redis has forgotten one.
 */
@Component
class IdempotencyKeys {

    static final Duration KEEP = Duration.ofHours(24);

    sealed interface Claim permits Claimed, Replay, InProgress, Mismatch {
    }

    /** This request owns the key and does the work. */
    record Claimed(String redisKey, String fingerprint) implements Claim {
    }

    /** The work is done; answer with what the first request answered. */
    record Replay(int status, String body) implements Claim {
    }

    record InProgress() implements Claim {
    }

    record Mismatch() implements Claim {
    }

    private final StringRedisTemplate redis;

    IdempotencyKeys(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** Values: "IN_PROGRESS fingerprint" while the work runs, "DONE fingerprint status body" after it. */
    Claim claim(String scope, String key, String fingerprint) {
        String redisKey = "idem:" + scope + ":" + key;
        if (Boolean.TRUE.equals(this.redis.opsForValue().setIfAbsent(redisKey, "IN_PROGRESS " + fingerprint, KEEP))) {
            return new Claimed(redisKey, fingerprint);
        }
        String stored = this.redis.opsForValue().get(redisKey);
        if (stored == null) {
            return claim(scope, key, fingerprint);   // it expired between the two commands
        }
        String[] parts = stored.split(" ", 4);
        if (!parts[1].equals(fingerprint)) {
            return new Mismatch();
        }
        if (parts[0].equals("IN_PROGRESS")) {
            return new InProgress();
        }
        return new Replay(Integer.parseInt(parts[2]), parts[3]);
    }

    /** Replace the marker with the response, keeping the expiry: SET ... XX KEEPTTL. */
    void complete(Claimed claim, int status, String body) {
        this.redis.opsForValue().setIfPresent(claim.redisKey(), "DONE " + claim.fingerprint() + " " + status + " " + body,
                Expiration.keepTtl());
    }

    /** The work failed before anything changed: free the key, so the client can retry with it. */
    void release(Claimed claim) {
        this.redis.delete(claim.redisKey());
    }
}
