package in.rasoirush.rules;

import static in.rasoirush.rules.TestData.PLACED_AT;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;

import org.junit.jupiter.api.Test;

class DeliveryPromiseTest {

    private static DeliveryPromise at(Duration afterPlacing) {
        return new DeliveryPromise(Clock.fixed(PLACED_AT.plus(afterPlacing), ZoneOffset.UTC));
    }

    @Test
    void dueTwentyMinutesAfterPlacing() {
        assertThat(at(Duration.ZERO).dueBy(PLACED_AT)).isEqualTo(Instant.parse("2027-03-14T13:45:00Z"));
    }

    @Test
    void lateOnlyAfterTwentyMinutes() {
        assertThat(at(Duration.ofMinutes(20)).isLate(PLACED_AT)).as("at exactly 20 minutes").isFalse();
        assertThat(at(Duration.ofMinutes(20).plusSeconds(1)).isLate(PLACED_AT)).as("at 20 minutes 1 second").isTrue();
    }

    @Test
    void remainingTimeNeverGoesNegative() {
        assertThat(at(Duration.ofMinutes(12)).remaining(PLACED_AT)).isEqualTo(Duration.ofMinutes(8));
        assertThat(at(Duration.ofMinutes(25)).remaining(PLACED_AT)).isEqualTo(Duration.ZERO);
    }
}
