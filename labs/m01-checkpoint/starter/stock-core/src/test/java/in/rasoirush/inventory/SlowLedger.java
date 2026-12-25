package in.rasoirush.inventory;

import java.time.Duration;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;

/** A ledger whose every write takes a little while, like an insert into a database table. */
final class SlowLedger implements StockLedger {

    private final Duration writeTime;
    private final Queue<LedgerEntry> entries = new ConcurrentLinkedQueue<>();

    SlowLedger(Duration writeTime) {
        this.writeTime = writeTime;
    }

    @Override
    public void record(LedgerEntry entry) {
        try {
            Thread.sleep(writeTime);   // a virtual thread unmounts here, so other threads run
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while writing the ledger", e);
        }
        entries.add(entry);
    }

    long reservations() {
        return entries.stream().filter(entry -> entry.units() < 0).count();
    }
}
