package in.rasoirush.inventory;

/** One line in the stock ledger: positive units for a restock, negative for a reservation. */
public record LedgerEntry(Sku sku, int units, String reason) {}
