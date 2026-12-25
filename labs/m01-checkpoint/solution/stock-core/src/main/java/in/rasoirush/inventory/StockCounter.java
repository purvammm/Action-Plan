package in.rasoirush.inventory;

import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.apache.commons.lang3.Validate;

/**
 * The units on one dark store's shelves, shared by every checkout thread. Simplified: one JVM.
 * Several instances of inventory-service share no memory, so there the decision belongs in the
 * database (a conditional UPDATE or SELECT ... FOR UPDATE, module 5).
 */
public final class StockCounter {

    private final Map<Sku, AtomicInteger> shelves = new ConcurrentHashMap<>();
    private final StockLedger ledger;

    public StockCounter(StockLedger ledger) {
        this.ledger = Objects.requireNonNull(ledger, "ledger");
    }

    public void restock(Sku sku, int units) {
        Validate.isTrue(units > 0, "units must be positive: %d", units);
        shelves.computeIfAbsent(sku, unused -> new AtomicInteger()).addAndGet(units);
        ledger.record(new LedgerEntry(sku, units, "restock"));
    }

    /** Takes the units off the shelf if it holds enough of them; returns false otherwise. */
    public boolean reserve(Sku sku, int units) {
        Validate.isTrue(units > 0, "units must be positive: %d", units);
        AtomicInteger shelf = shelves.get(sku);
        if (shelf == null) {
            return false;
        }
        // fixed: the check and the act are one atomic step. compareAndSet succeeds only if no
        // other thread changed the count since this thread read it; otherwise read again and retry.
        int now;
        do {
            now = shelf.get();
            if (now < units) {
                return false;
            }
        } while (!shelf.compareAndSet(now, now - units));
        // the slow ledger write happens after the decision, outside any lock
        ledger.record(new LedgerEntry(sku, -units, "reserve"));
        return true;
    }

    public int available(Sku sku) {
        AtomicInteger shelf = shelves.get(sku);
        return shelf == null ? 0 : shelf.get();
    }
}
