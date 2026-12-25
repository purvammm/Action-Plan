package in.rasoirush.participants;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// inventory-service: reserve and release are idempotent per order ID
@Component
public class Inventory {

    private final JdbcClient jdbc;

    Inventory(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public boolean reserve(String orderId, String store, String sku, int quantity) {
        int fresh = jdbc.sql("insert into reservation (order_id, store, sku, quantity, status) values (?, ?, ?, ?, 'RESERVED') on conflict do nothing")
                .params(orderId, store, sku, quantity).update();
        if (fresh == 0) {
            return true;                                         // a retried command: already reserved
        }
        int updated = jdbc.sql("update stock set units = units - ? where store = ? and sku = ? and units >= ?")
                .params(quantity, store, sku, quantity).update();
        if (updated == 0) {
            jdbc.sql("update reservation set status = 'REJECTED' where order_id = ?").param(orderId).update();
        }
        return updated == 1;
    }

    // The compensation for reserve: put the units back, once
    @Transactional
    public void release(String orderId) {
        jdbc.sql("""
                update stock s set units = s.units + r.quantity
                from reservation r
                where r.order_id = ? and r.status = 'RESERVED' and s.store = r.store and s.sku = r.sku""")
                .param(orderId).update();
        jdbc.sql("update reservation set status = 'RELEASED' where order_id = ? and status = 'RESERVED'").param(orderId).update();
    }
}
