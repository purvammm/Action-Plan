package in.rasoirush.inventory;

/** Where every stock movement is written down. In the store this is a database table, so a write takes time. */
public interface StockLedger {

    void record(LedgerEntry entry);
}
