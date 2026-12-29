package in.rasoirush.outbox;

import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * A chaos switch, off unless rr.chaos.relay-crash-every is set or crashEvery(n) is called. Every n-th batch,
 * the relay "crashes" after Kafka acknowledged its records and before its own commit: the rows stay
 * unpublished and go out again.
 */
@Component
public class RelayChaos {

    private volatile int every;
    private final AtomicInteger batches = new AtomicInteger();
    private final AtomicInteger crashes = new AtomicInteger();
    private final AtomicInteger resent = new AtomicInteger();

    RelayChaos(@Value("${rr.chaos.relay-crash-every:0}") int every) {
        this.every = every;
    }

    /** The chaos run switches it on and off; 0 means off. */
    public void crashEvery(int batches) {
        this.every = batches;
    }

    void afterAcknowledged(int rows) {
        if (every > 0 && batches.incrementAndGet() % every == 0) {
            crashes.incrementAndGet();
            resent.addAndGet(rows);
            throw new RelayCrashedException("chaos: relay killed after the Kafka acknowledgement, before its commit (" + rows + " rows)");
        }
    }

    public int crashes() {
        return crashes.get();
    }

    /** Rows that were acknowledged by Kafka in a crashed batch, so published twice. */
    public int resentRows() {
        return resent.get();
    }

    static class RelayCrashedException extends RuntimeException {
        RelayCrashedException(String message) {
            super(message);
        }
    }
}
