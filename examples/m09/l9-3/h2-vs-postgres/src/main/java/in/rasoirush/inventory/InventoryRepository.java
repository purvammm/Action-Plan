package in.rasoirush.inventory;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class InventoryRepository {

    private final JdbcClient jdbc;

    public InventoryRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    // A delivery from the warehouse: one statement whether or not the row exists yet.
    public void receive(String sku, String storeCode, int quantity) {
        jdbc.sql("""
                insert into stock (sku, store_code, on_hand) values (:sku, :store, :qty)
                on conflict (sku, store_code) do update set on_hand = stock.on_hand + excluded.on_hand,
                                                           updated_at = now()
                """).param("sku", sku).param("store", storeCode).param("qty", quantity).update();
    }

    public int onHand(String sku, String storeCode) {
        return jdbc.sql("select on_hand from stock where sku = :sku and store_code = :store")
                .param("sku", sku).param("store", storeCode).query(Integer.class).single();
    }

    public void take(String sku, String storeCode, int quantity) {
        jdbc.sql("update stock set on_hand = on_hand - :qty where sku = :sku and store_code = :store")
                .param("qty", quantity).param("sku", sku).param("store", storeCode).update();
    }

    public void reserve(String orderNumber, String sku, int quantity) {
        jdbc.sql("insert into reservation (order_number, sku, quantity, status) values (:order, :sku, :qty, 'ACTIVE')")
                .param("order", orderNumber).param("sku", sku).param("qty", quantity).update();
    }

    public void release(String orderNumber, String sku) {
        jdbc.sql("update reservation set status = 'RELEASED' where order_number = :order and sku = :sku and status = 'ACTIVE'")
                .param("order", orderNumber).param("sku", sku).update();
    }
}
