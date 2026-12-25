package in.rasoirush.rules;

import java.time.Duration;
import java.util.Objects;

/**
 * A stand-in for a dark store's stock API, used by the demo and the tests: it answers after a
 * fixed latency, or fails after that latency when the store is offline. It also records whether
 * its last call ran on a virtual thread.
 */
public final class SimulatedStore implements StockClient {

    private final String store;
    private final int units;
    private final Duration latency;
    private final boolean offline;
    private volatile boolean lastCallOnVirtualThread;

    private SimulatedStore(String store, int units, Duration latency, boolean offline) {
        this.store = Objects.requireNonNull(store, "store");
        this.units = units;
        this.latency = Objects.requireNonNull(latency, "latency");
        this.offline = offline;
    }

    public static SimulatedStore answering(String store, int units, Duration latency) {
        return new SimulatedStore(store, units, latency, false);
    }

    public static SimulatedStore offline(String store, Duration latency) {
        return new SimulatedStore(store, 0, latency, true);
    }

    @Override
    public String store() {
        return store;
    }

    @Override
    public StockAnswer stockOf(Sku sku) throws InterruptedException {
        lastCallOnVirtualThread = Thread.currentThread().isVirtual();
        Thread.sleep(latency);   // stands in for an HTTP call to the store; it reacts to interruption
        if (offline) {
            throw new IllegalStateException(store + " is offline");
        }
        return new StockAnswer(store, sku, units);
    }

    public boolean lastCallOnVirtualThread() {
        return lastCallOnVirtualThread;
    }
}
