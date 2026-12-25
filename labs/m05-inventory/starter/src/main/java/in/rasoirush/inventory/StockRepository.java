package in.rasoirush.inventory;

import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class StockRepository {

    private final JdbcClient jdbc;

    public StockRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** A plain read: MVCC returns the last committed version and never waits for writers. */
    public Optional<StockLevel> find(String storeCode, String sku) {
        return jdbc.sql("""
                select store_code, sku, on_hand, reserved
                from stock where store_code = :store and sku = :sku""")
                .param("store", storeCode)
                .param("sku", sku)
                .query(StockLevel.class)
                .optional();
    }

    // STEP 2: add lockForUpdate(String storeCode, String sku) returning Optional<StockLevel>:
    // the same query as find(), ending in FOR UPDATE. The row lock lasts until the transaction
    // ends, so it only helps inside one (step 3).

    /** Writes a value computed in Java. Safe only while this transaction holds the row lock. */
    public void setReserved(String storeCode, String sku, int reserved) {
        int rows = jdbc.sql("""
                update stock set reserved = :reserved
                where store_code = :store and sku = :sku""")
                .param("reserved", reserved)
                .param("store", storeCode)
                .param("sku", sku)
                .update();
        if (rows != 1) {
            throw new IllegalStateException("No stock row for " + storeCode + "/" + sku);
        }
    }
}
