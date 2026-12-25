package in.rasoirush.rules;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/**
 * The 20-minute delivery promise. Every rule here depends on "now", so "now" comes from an
 * injected {@link Clock}: production passes {@code Clock.systemUTC()}, tests a clock they control.
 */
public final class DeliveryPromise {

    public static final Duration PROMISE = Duration.ofMinutes(20);

    private final Clock clock;

    public DeliveryPromise(Clock clock) {
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    public Instant dueBy(Instant placedAt) {
        return placedAt.plus(PROMISE);
    }

    /** Late once the clock has passed the due time; exactly 20 minutes is still on time. */
    public boolean isLate(Instant placedAt) {
        // STEP 3: read "now" from the injected clock; Instant.now() ties the result to the wall clock
        return Instant.now().isAfter(dueBy(placedAt));
    }

    /** Time left before the promise is broken; never negative. */
    public Duration remaining(Instant placedAt) {
        // STEP 3: read "now" from the injected clock here too
        Duration left = Duration.between(Instant.now(), dueBy(placedAt));
        return left.isNegative() ? Duration.ZERO : left;
    }
}
