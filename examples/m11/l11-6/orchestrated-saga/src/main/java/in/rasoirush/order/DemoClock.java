package in.rasoirush.order;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.springframework.stereotype.Component;

// An injected clock (lesson 1.5), so the demo can move time forward instead of sleeping
@Component
public class DemoClock extends Clock {

    private volatile Instant now = Instant.parse("2027-03-14T19:00:00Z");

    public void advance(Duration duration) {
        now = now.plus(duration);
    }

    @Override public Instant instant() { return now; }
    @Override public ZoneId getZone() { return ZoneOffset.UTC; }
    @Override public Clock withZone(ZoneId zone) { return this; }
}
