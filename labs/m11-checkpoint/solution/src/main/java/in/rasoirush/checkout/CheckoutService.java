package in.rasoirush.checkout;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/** Places an order: OrderPlaced reserves its stock, then PaySetu takes the money or the stock goes back. */
@Service
public class CheckoutService {

    record OrderPlaced(String orderId, String store, String sku, int quantity) {}

    record OrderCancelled(String orderId, String reason) {}

    private final JdbcClient jdbc;
    private final TransactionTemplate tx;
    private final Outbox outbox;
    private final PaySetuClient paySetu;
    private final Faults faults;
    private final JsonMapper json;

    CheckoutService(JdbcClient jdbc, TransactionTemplate tx, Outbox outbox, PaySetuClient paySetu, Faults faults, JsonMapper json) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.outbox = outbox;
        this.paySetu = paySetu;
        this.faults = faults;
        this.json = json;
    }

    /** Returns CONFIRMED or CANCELLED. */
    public String place(PlaceOrder o) {
        // The order and its event commit together, or neither does: no ghost events, no lost ones.
        tx.executeWithoutResult(status -> {
            jdbc.sql("insert into orders (order_id, vpa, amount, status) values (?, ?, ?, 'PENDING')")
                    .params(o.orderId(), o.vpa(), o.amount()).update();
            outbox.add(o.orderId(), "OrderPlaced", json.writeValueAsString(new OrderPlaced(o.orderId(), o.store(), o.sku(), o.quantity())));
            faults.afterEvent(o.orderId());
        });
        // One key for this payment, on every attempt: PaySetu charges once.
        String key = UUID.nameUUIDFromBytes(("charge:" + o.orderId()).getBytes(StandardCharsets.UTF_8)).toString();
        String result = paySetu.charge(o.orderId(), o.vpa(), o.amount(), key);
        String status = "CAPTURED".equals(result) ? "CONFIRMED" : "CANCELLED";
        tx.executeWithoutResult(s -> {
            jdbc.sql("update orders set status = ? where order_id = ?").params(status, o.orderId()).update();
            if (status.equals("CANCELLED")) {
                // The compensation: the stock reserved for this order goes back on sale, through the outbox.
                outbox.add(o.orderId(), "OrderCancelled", json.writeValueAsString(new OrderCancelled(o.orderId(), "payment " + result)));
            }
        });
        return status;
    }
}
