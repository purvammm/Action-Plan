package in.rasoirush.inventory;

import java.util.Optional;

import in.rasoirush.inventory.Events.OrderPlaced;
import in.rasoirush.inventory.Events.StockReservationFailed;
import in.rasoirush.inventory.Events.StockReserved;
import in.rasoirush.outbox.Outbox;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/** Reserve, confirm and release: each one a local transaction, each one safe to repeat for an order. */
@Service
class StockService {

    private final JdbcClient jdbc;
    private final Outbox outbox;
    private final JsonMapper json;

    StockService(JdbcClient jdbc, Outbox outbox, JsonMapper json) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.json = json;
    }

    @Transactional(propagation = Propagation.MANDATORY)
    void reserve(OrderPlaced order) {
        int fresh = jdbc.sql("""
                insert into reservation (order_id, store, sku, quantity, status) values (:order, :store, :sku, :qty, 'NEW')
                on conflict do nothing""")
                .param("order", order.orderId()).param("store", order.store()).param("sku", order.sku()).param("qty", order.quantity())
                .update();
        if (fresh == 0) {
            return;                                                    // this order was handled before
        }
        int taken = jdbc.sql("""
                update stock set reserved = reserved + :qty
                where store = :store and sku = :sku and on_hand - reserved >= :qty""")
                .param("qty", order.quantity()).param("store", order.store()).param("sku", order.sku())
                .update();
        if (taken == 1) {
            setStatus(order.orderId(), "RESERVED");
            outbox.add("inventory-events", order.orderId(), "StockReserved",
                    json.writeValueAsString(new StockReserved(order.orderId(), order.store(), order.sku(), order.quantity())));
        } else {
            setStatus(order.orderId(), "REJECTED");
            int available = jdbc.sql("select coalesce(max(on_hand - reserved), 0) from stock where store = :store and sku = :sku")
                    .param("store", order.store()).param("sku", order.sku()).query(Integer.class).single();
            outbox.add("inventory-events", order.orderId(), "StockReservationFailed", json.writeValueAsString(
                    new StockReservationFailed(order.orderId(), order.store(), order.sku(), order.quantity(), available)));
        }
    }

    /** The order is paid: the reserved units leave the shelf. */
    @Transactional(propagation = Propagation.MANDATORY)
    void confirm(String orderId) {
        held(orderId, "CONFIRMED").ifPresent(r -> jdbc.sql("""
                update stock set on_hand = on_hand - :qty, reserved = reserved - :qty where store = :store and sku = :sku""")
                .param("qty", r.quantity()).param("store", r.store()).param("sku", r.sku()).update());
    }

    /** The compensation for reserve: the units go back on sale, once. */
    @Transactional(propagation = Propagation.MANDATORY)
    void release(String orderId) {
        held(orderId, "RELEASED").ifPresent(r -> jdbc.sql("""
                update stock set reserved = reserved - :qty where store = :store and sku = :sku""")
                .param("qty", r.quantity()).param("store", r.store()).param("sku", r.sku()).update());
    }

    record Held(String store, String sku, int quantity) {}

    // Moves a RESERVED reservation to its next status; empty when there was none (rejected, done before).
    private Optional<Held> held(String orderId, String next) {
        return jdbc.sql("""
                update reservation set status = :next, updated_at = now() where order_id = :order and status = 'RESERVED'
                returning store, sku, quantity""")
                .param("next", next).param("order", orderId)
                .query((rs, n) -> new Held(rs.getString(1), rs.getString(2), rs.getInt(3)))
                .optional();
    }

    private void setStatus(String orderId, String status) {
        jdbc.sql("update reservation set status = :status, updated_at = now() where order_id = :order")
                .param("status", status).param("order", orderId).update();
    }
}
