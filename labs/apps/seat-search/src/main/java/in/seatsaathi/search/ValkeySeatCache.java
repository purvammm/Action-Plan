package in.seatsaathi.search;

import java.time.Duration;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.RedisCallback;
import org.springframework.data.redis.core.StringRedisTemplate;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Valkey keys, shared with booking-api (see labs/apps/README.md):
 * <ul>
 *   <li>{@code hold:BLR-PNQ:2027-03-14:L12}: a seat hold, set by booking-api with a 300 s TTL;</li>
 *   <li>{@code booked:BLR-PNQ:2027-03-14}: a set of booked berths, written by booking-api;</li>
 *   <li>{@code seats:BLR-PNQ:2027-03-14}: this service's cached answer (JSON, short TTL), deleted by
 *       booking-api after every booking so a customer sees their own seat as booked.</li>
 * </ul>
 */
final class ValkeySeatCache implements SeatCache {

    private final StringRedisTemplate redis;
    private final JsonMapper json;
    private final Duration ttl;

    ValkeySeatCache(StringRedisTemplate redis, JsonMapper json, Duration ttl) {
        this.redis = redis;
        this.json = json;
        this.ttl = ttl;
    }

    static String cacheKey(Route route, LocalDate date) {
        return "seats:" + route.code() + ":" + date;
    }

    static String bookedKey(Route route, LocalDate date) {
        return "booked:" + route.code() + ":" + date;
    }

    static String holdKey(Route route, LocalDate date, String berth) {
        return "hold:" + route.code() + ":" + date + ":" + berth;
    }

    @Override
    public Optional<Unavailable> cached(Route route, LocalDate date) {
        String value = redis.opsForValue().get(cacheKey(route, date));
        if (value == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(json.readValue(value, Unavailable.class));
        } catch (JacksonException unreadable) {
            return Optional.empty(); // treat a damaged entry as a miss; store() overwrites it
        }
    }

    @Override
    public Unavailable live(Route route, LocalDate date) {
        Set<String> booked = redis.opsForSet().members(bookedKey(route, date));
        List<String> keys = SeatAvailability.BERTHS.stream().map(berth -> holdKey(route, date, berth)).toList();
        List<String> holds = redis.opsForValue().multiGet(keys); // one round trip for all 36 berths
        List<String> held = new ArrayList<>();
        for (int i = 0; holds != null && i < keys.size(); i++) {
            if (holds.get(i) != null) {
                held.add(SeatAvailability.BERTHS.get(i));
            }
        }
        return Unavailable.of(booked == null ? Set.of() : booked, held);
    }

    @Override
    public void store(Route route, LocalDate date, Unavailable unavailable) {
        redis.opsForValue().set(cacheKey(route, date), json.writeValueAsString(unavailable), ttl);
    }

    @Override
    public void ping() {
        redis.execute((RedisCallback<String>) RedisConnection::ping);
    }
}
