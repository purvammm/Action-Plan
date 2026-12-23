package in.seatsaathi.booking;

import java.time.Duration;
import java.util.List;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.stereotype.Component;

import tools.jackson.databind.json.JsonMapper;

/**
 * Valkey keys (shared with seat-search and ticket-pdf-worker; see labs/apps/README.md):
 * <ul>
 *   <li>{@code hold:BLR-PNQ:2027-03-14:L12}: the hold, value {@code <customer>#<token>}, TTL 300 s;</li>
 *   <li>{@code booked:BLR-PNQ:2027-03-14}: a set of booked berths, which seat-search shows;</li>
 *   <li>{@code seats:BLR-PNQ:2027-03-14}: seat-search's cached answer, deleted after each booking;</li>
 *   <li>{@code tickets:pending}: a list of ticket jobs (JSON) for ticket-pdf-worker.</li>
 * </ul>
 */
@Component
class ValkeySeatHolds implements SeatHolds {

    static final String TICKET_QUEUE = "tickets:pending";

    /** Compare-and-delete in one step, so a late release never drops someone else's hold. */
    private static final RedisScript<Long> RELEASE = new DefaultRedisScript<>("""
            if redis.call('GET', KEYS[1]) == ARGV[1] then
              return redis.call('DEL', KEYS[1])
            end
            return 0""", Long.class);

    private final StringRedisTemplate redis;
    private final JsonMapper json;

    ValkeySeatHolds(StringRedisTemplate redis, JsonMapper json) {
        this.redis = redis;
        this.json = json;
    }

    static String holdKey(SeatRequest seat) {
        return "hold:" + seat.route().code() + ":" + seat.date() + ":" + seat.seat();
    }

    @Override
    public boolean hold(SeatRequest seat, String token, Duration ttl) {
        return Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(holdKey(seat), token, ttl));
    }

    @Override
    public long secondsLeft(SeatRequest seat) {
        Long ttl = redis.getExpire(holdKey(seat));
        return ttl == null ? 0 : Math.max(ttl, 0);
    }

    @Override
    public void release(SeatRequest seat, String token) {
        redis.execute(RELEASE, List.of(holdKey(seat)), token);
    }

    @Override
    public void booked(Booking booking, TicketJob ticket) {
        String bus = booking.route() + ":" + booking.date();
        redis.opsForSet().add("booked:" + bus, booking.seat());
        redis.delete("seats:" + bus);
        redis.opsForList().rightPush(TICKET_QUEUE, json.writeValueAsString(ticket));
    }
}
