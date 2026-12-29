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
        // STEP 5: claim the key in one command: SET redisKey "IN_PROGRESS <fingerprint>" NX PX for
        // KEEP (opsForValue().setIfAbsent). If another request holds it, read what is stored: another
        // fingerprint is a Mismatch, IN_PROGRESS is InProgress, "DONE <fingerprint> <status> <body>"
        // is a Replay. If the key expired between the two commands, try again.
        return new Claimed(redisKey, fingerprint);
    }

    /** Replace the marker with the response, keeping the expiry: SET ... XX KEEPTTL. */
    void complete(Claimed claim, int status, String body) {
        // STEP 5: replace the marker with "DONE <fingerprint> <status> <body>" and keep its expiry:
        // SET ... XX KEEPTTL (setIfPresent with Expiration.keepTtl()).
    }

    /** The work failed before anything changed: free the key, so the client can retry with it. */
    void release(Claimed claim) {
        this.redis.delete(claim.redisKey());
    }
}
