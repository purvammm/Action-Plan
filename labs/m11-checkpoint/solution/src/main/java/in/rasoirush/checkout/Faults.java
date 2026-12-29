package in.rasoirush.checkout;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.stereotype.Component;

/**
 * Fault injection for the tests and for verify.sh. Keep every call to it where it is: the checks rely on
 * them. Production never switches anything on.
 */
@Component
public class Faults {

    private final Set<String> crashAfterEvent = ConcurrentHashMap.newKeySet();
    private final AtomicInteger relayCrashes = new AtomicInteger();

    /** The next order with this ID fails right after its OrderPlaced was written or sent: its transaction rolls back. */
    public void crashAfterEventOf(String orderId) {
        crashAfterEvent.add(orderId);
    }

    /** The relay crashes after Kafka acknowledged its next n batches, before it marks them published. */
    public void crashRelay(int batches) {
        relayCrashes.set(batches);
    }

    /** How many of the requested relay crashes have not happened yet. */
    public int relayCrashesLeft() {
        return relayCrashes.get();
    }

    void afterEvent(String orderId) {
        if (crashAfterEvent.remove(orderId)) {
            throw new IllegalStateException("fault: checkout crashed after the OrderPlaced of " + orderId);
        }
    }

    void afterRelayAcknowledged() {
        if (relayCrashes.getAndUpdate(n -> Math.max(0, n - 1)) > 0) {
            throw new IllegalStateException("fault: relay crashed after the Kafka acknowledgement, before its commit");
        }
    }
}
