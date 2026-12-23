package in.seatsaathi.search;

import java.time.Duration;
import java.time.LocalDate;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

/**
 * Answers seat searches. The cache is cache-aside: read Valkey first; on a miss, ask the
 * operator's inventory (simulated by a short delay), overlay holds and bookings, and cache the
 * result for a few seconds.
 *
 * <p>Valkey is never required. Without it ({@code SEAT_CACHE=none}), or while it is unreachable,
 * the service still answers, just without holds and bookings. After a Valkey error it skips Valkey
 * for {@link #COOLDOWN}, so a dead cache does not add a timeout to every request.
 */
public class SeatSearchService {

    static final Duration COOLDOWN = Duration.ofSeconds(5);
    private static final Logger log = LoggerFactory.getLogger(SeatSearchService.class);

    private final SeatCache cache; // null when SEAT_CACHE=none
    private final Duration inventoryDelay;
    private final String servedBy;
    private final Map<String, Counter> results;

    private volatile boolean coolingDown;
    private volatile long cooldownEndsAt; // System.nanoTime() value

    public SeatSearchService(SeatCache cache, Duration inventoryDelay, String servedBy, MeterRegistry meters) {
        this.cache = cache;
        this.inventoryDelay = inventoryDelay;
        this.servedBy = servedBy;
        this.results = Stream.of("hit", "miss", "none", "unavailable").collect(Collectors.toUnmodifiableMap(
                Function.identity(),
                result -> Counter.builder("seat.search.cache.requests")
                        .description("Seat searches by cache result")
                        .tag("result", result)
                        .register(meters)));
    }

    /** {@code valkey} or {@code none}. */
    public String cacheMode() {
        return cache == null ? "none" : "valkey";
    }

    Optional<SeatCache> cache() {
        return Optional.ofNullable(cache);
    }

    public SeatAvailability search(Route route, LocalDate date) {
        if (cache == null) {
            lookUpInventory();
            return answer(route, date, Unavailable.NONE, "none");
        }
        if (coolingDown && System.nanoTime() - cooldownEndsAt < 0) {
            lookUpInventory();
            return answer(route, date, Unavailable.NONE, "unavailable");
        }
        coolingDown = false;
        boolean inventoryDone = false;
        try {
            Optional<Unavailable> hit = cache.cached(route, date);
            if (hit.isPresent()) {
                return answer(route, date, hit.get(), "hit");
            }
            lookUpInventory();
            inventoryDone = true;
            Unavailable live = cache.live(route, date);
            cache.store(route, date, live);
            return answer(route, date, live, "miss");
        } catch (DataAccessException e) {
            cooldownEndsAt = System.nanoTime() + COOLDOWN.toNanos();
            coolingDown = true;
            log.warn("Valkey is unavailable ({}); answering without seat holds for the next {} s",
                    e.getMostSpecificCause().getMessage(), COOLDOWN.toSeconds());
            if (!inventoryDone) {
                lookUpInventory();
            }
            return answer(route, date, Unavailable.NONE, "unavailable");
        }
    }

    private SeatAvailability answer(Route route, LocalDate date, Unavailable unavailable, String result) {
        results.get(result).increment();
        return SeatAvailability.of(route, date, unavailable, result, servedBy);
    }

    /** Stands in for the bus operator's inventory API, which is what the cache saves us from. */
    private void lookUpInventory() {
        if (inventoryDelay.isZero() || inventoryDelay.isNegative()) {
            return;
        }
        try {
            Thread.sleep(inventoryDelay);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
