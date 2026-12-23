package in.seatsaathi.search;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.RedisConnectionFailureException;

import io.micrometer.core.instrument.simple.SimpleMeterRegistry;

class SeatSearchServiceTest {

    private static final Route BLR_PNQ = Route.find("BLR-PNQ").orElseThrow();
    private static final LocalDate HOLI = LocalDate.parse("2027-03-14");

    private final SimpleMeterRegistry meters = new SimpleMeterRegistry();

    @Test
    void withoutValkeyEveryBerthIsAvailable() {
        var service = new SeatSearchService(null, Duration.ZERO, "test-pod", meters);

        SeatAvailability answer = service.search(BLR_PNQ, HOLI);

        assertThat(service.cacheMode()).isEqualTo("none");
        assertThat(answer.cache()).isEqualTo("none");
        assertThat(answer.seatsTotal()).isEqualTo(36);
        assertThat(answer.seatsLeft()).isEqualTo(36);
        assertThat(answer.fare()).isEqualTo("₹1,249");
        assertThat(answer.from()).isEqualTo("Bengaluru");
        assertThat(answer.servedBy()).isEqualTo("test-pod");
        assertThat(answer.seats()).first().isEqualTo(new SeatAvailability.Seat("L1", "lower", "available"));
        assertThat(answer.seats()).last().isEqualTo(new SeatAvailability.Seat("U18", "upper", "available"));
    }

    @Test
    void missThenHitShowsHoldsAndBookings() {
        var cache = new FakeCache();
        cache.live = Unavailable.of(List.of("L1"), List.of("L12", "L1"));
        var service = new SeatSearchService(cache, Duration.ZERO, "test-pod", meters);

        SeatAvailability first = service.search(BLR_PNQ, HOLI);
        SeatAvailability second = service.search(BLR_PNQ, HOLI);

        assertThat(first.cache()).isEqualTo("miss");
        assertThat(second.cache()).isEqualTo("hit");
        assertThat(second.seatsLeft()).isEqualTo(34);
        assertThat(status(second, "L1")).isEqualTo("booked"); // booked wins over a leftover hold
        assertThat(status(second, "L12")).isEqualTo("held");
        assertThat(status(second, "U3")).isEqualTo("available");
        assertThat(meters.get("seat.search.cache.requests").tag("result", "hit").counter().count()).isEqualTo(1);
    }

    @Test
    void valkeyFailureStillAnswersAndBacksOff() {
        var cache = new FakeCache();
        cache.down = true;
        var service = new SeatSearchService(cache, Duration.ZERO, "test-pod", meters);

        SeatAvailability failed = service.search(BLR_PNQ, HOLI);
        cache.down = false;
        SeatAvailability duringCooldown = service.search(BLR_PNQ, HOLI);

        assertThat(failed.cache()).isEqualTo("unavailable");
        assertThat(failed.seatsLeft()).isEqualTo(36);
        assertThat(duringCooldown.cache()).isEqualTo("unavailable");
        assertThat(cache.calls).as("Valkey is skipped during the cool-down").isEqualTo(1);
    }

    private static String status(SeatAvailability answer, String berth) {
        return answer.seats().stream().filter(s -> s.seat().equals(berth)).findFirst().orElseThrow().status();
    }

    private static final class FakeCache implements SeatCache {
        final Map<String, Unavailable> stored = new HashMap<>();
        Unavailable live = Unavailable.NONE;
        boolean down;
        int calls;

        @Override
        public Optional<Unavailable> cached(Route route, LocalDate date) {
            calls++;
            if (down) {
                throw new RedisConnectionFailureException("Unable to connect to valkey:6379");
            }
            return Optional.ofNullable(stored.get(route.code() + date));
        }

        @Override
        public Unavailable live(Route route, LocalDate date) {
            return live;
        }

        @Override
        public void store(Route route, LocalDate date, Unavailable unavailable) {
            stored.put(route.code() + date, unavailable);
        }

        @Override
        public void ping() {
        }
    }
}
