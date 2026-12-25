package in.rasoirush.inventory;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class ReservationRepository {

    private final JdbcClient jdbc;

    public ReservationRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public long insert(String storeCode, String sku, int quantity, String orderRef) {
        var keys = new GeneratedKeyHolder();
        jdbc.sql("""
                insert into reservation (store_code, sku, quantity, order_ref)
                values (:store, :sku, :quantity, :orderRef)""")
                .param("store", storeCode)
                .param("sku", sku)
                .param("quantity", quantity)
                .param("orderRef", orderRef)
                .update(keys, "id");
        return keys.getKeyAs(Long.class);
    }
}
