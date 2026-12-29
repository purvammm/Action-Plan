package in.rasoirush.inventory;

import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;

// Reserve and release are idempotent per order ID: the saga may send either command more than once.
@Service
public class Reservations {

    private static final Logger log = LoggerFactory.getLogger(Reservations.class);

    public record Stock(String storeCode, String sku, int onHand, int reserved, int available) {}

    public record Reservation(String orderId, String storeCode, String sku, int quantity, String status) {}

    public sealed interface Outcome {}
    public record Reserved(Reservation reservation, boolean replayed) implements Outcome {}
    public record Rejected(String storeCode, String sku, int requested, int available) implements Outcome {}

    private final JdbcClient jdbc;

    Reservations(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Stock> stock(String storeCode, String sku) {
        return jdbc.sql("""
                select store_code, sku, on_hand, reserved, on_hand - reserved
                from stock where store_code = :store and sku = :sku""")
                .param("store", storeCode).param("sku", sku)
                .query((rs, n) -> new Stock(rs.getString(1), rs.getString(2), rs.getInt(3), rs.getInt(4), rs.getInt(5)))
                .optional();
    }

    @Transactional
    public Outcome reserve(String storeCode, String orderId, String sku, int quantity) {
        // Claim the order ID first: a concurrent duplicate waits on the primary key, then finds the row.
        int fresh = jdbc.sql("""
                insert into reservation (order_id, store_code, sku, quantity, status)
                values (:order, :store, :sku, :qty, 'RESERVED') on conflict (order_id) do nothing""")
                .param("order", orderId).param("store", storeCode).param("sku", sku).param("qty", quantity)
                .update();
        if (fresh == 0) {
            return new Reserved(find(orderId).orElseThrow(), true);
        }
        // One conditional update (lesson 5.4): the row lock it takes serialises buyers of this SKU.
        int updated = jdbc.sql("""
                update stock set reserved = reserved + :qty
                where store_code = :store and sku = :sku and on_hand - reserved >= :qty""")
                .param("qty", quantity).param("store", storeCode).param("sku", sku)
                .update();
        if (updated == 0) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            int available = stock(storeCode, sku).map(Stock::available).orElse(0);
            log.info("out of stock for {}: {} x {} at {}, {} left", orderId, quantity, sku, storeCode, available);
            return new Rejected(storeCode, sku, quantity, available);
        }
        log.info("reserved {} x {} at {} for {}", quantity, sku, storeCode, orderId);
        return new Reserved(new Reservation(orderId, storeCode, sku, quantity, "RESERVED"), false);
    }

    // The compensation for reserve: put the units back, once.
    @Transactional
    public Optional<Reservation> release(String orderId) {
        int released = jdbc.sql("""
                update reservation set status = 'RELEASED', updated_at = now()
                where order_id = :order and status = 'RESERVED'""")
                .param("order", orderId).update();
        if (released == 1) {
            jdbc.sql("""
                    update stock s set reserved = s.reserved - r.quantity
                    from reservation r
                    where r.order_id = :order and s.store_code = r.store_code and s.sku = r.sku""")
                    .param("order", orderId).update();
            log.info("released the reservation for {}", orderId);
        }
        return find(orderId);
    }

    private Optional<Reservation> find(String orderId) {
        return jdbc.sql("select order_id, store_code, sku, quantity, status from reservation where order_id = :order")
                .param("order", orderId)
                .query((rs, n) -> new Reservation(rs.getString(1), rs.getString(2), rs.getString(3), rs.getInt(4), rs.getString(5)))
                .optional();
    }
}
