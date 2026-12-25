package in.rasoirush.inventory;

import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;

import org.apache.commons.lang3.Validate;

/**
 * The units on one dark store's shelves, shared by every checkout thread. Simplified: one JVM.
 * Several instances of inventory-service share no memory, so there the decision belongs in the
 * database (a conditional UPDATE or SELECT ... FOR UPDATE, module 5).
 */
public final class StockCounter {

    private final Map<Sku, Integer> shelves = new ConcurrentHashMap<>();   // a ConcurrentHashMap, so checkout threads can share it
    private final StockLedger ledger;

    public StockCounter(StockLedger ledger) {
        this.ledger = Objects.requireNonNull(ledger, "ledger");
    }

    public void restock(Sku sku, int units) {
        Validate.isTrue(units > 0, "units must be positive: %d", units);
        shelves.merge(sku, units, Integer::sum);
        ledger.record(new LedgerEntry(sku, units, "restock"));
    }

    /** Takes the units off the shelf if it holds enough of them; returns false otherwise. */
    public boolean reserve(Sku sku, int units) {
        Validate.isTrue(units > 0, "units must be positive: %d", units);
        int available = shelves.getOrDefault(sku, 0);
        if (available < units) {
            return false;
        }
        ledger.record(new LedgerEntry(sku, -units, "reserve"));
        shelves.put(sku, available - units);
        return true;
    }

    public int available(Sku sku) {
        return shelves.getOrDefault(sku, 0);
    }
}
