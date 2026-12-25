package in.rasoirush.inventory;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class StockRepository {

    private final JdbcClient jdbc;

    public StockRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<StockLine> findBySku(String sku) {
        return jdbc.sql("""
                select store_code, sku, on_hand, reserved
                from stock where sku = :sku order by store_code""")
                .param("sku", sku)
                .query(StockLine.class)
                .list();
    }

    public Optional<StockLine> find(String storeCode, String sku) {
        return jdbc.sql("""
                select store_code, sku, on_hand, reserved
                from stock where store_code = :store and sku = :sku""")
                .param("store", storeCode)
                .param("sku", sku)
                .query(StockLine.class)
                .optional();
    }

    // One statement checks and changes the row, so two buyers cannot both take the last pack.
    public boolean reserve(String storeCode, String sku, int quantity) {
        int rows = jdbc.sql("""
                update stock set reserved = reserved + :qty
                where store_code = :store and sku = :sku and on_hand - reserved >= :qty""")
                .param("qty", quantity)
                .param("store", storeCode)
                .param("sku", sku)
                .update();
        return rows == 1;
    }

    public long recordMovement(StockMovement movement) {
        var keys = new GeneratedKeyHolder();
        jdbc.sql("""
                insert into stock_movement (store_code, sku, delta, reason)
                values (:storeCode, :sku, :delta, :reason)""")
                .paramSource(movement)
                .update(keys, "id");
        return keys.getKeyAs(Long.class);
    }

    // Spring Framework 7.1: a fluent batch, one entry per record, one executeBatch() call.
    public int[] recordMovements(List<StockMovement> movements) {
        return jdbc.sql("""
                insert into stock_movement (store_code, sku, delta, reason)
                values (:storeCode, :sku, :delta, :reason)""")
                .batch()
                .entries(movements)
                .update();
    }
}
