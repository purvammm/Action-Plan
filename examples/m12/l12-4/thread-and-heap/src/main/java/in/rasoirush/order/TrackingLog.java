package in.rasoirush.order;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.springframework.stereotype.Component;

/** Planted bug 2: an audit list that nobody ever trims. */
@Component
class TrackingLog {

    record TrackingEvent(String orderId, String status, Instant at, byte[] riderSnapshot) {}

    private static final List<TrackingEvent> EVENTS = Collections.synchronizedList(new ArrayList<>());

    void record(String orderId, String status) {
        EVENTS.add(new TrackingEvent(orderId, status, Instant.now(), new byte[2048]));
    }
}
