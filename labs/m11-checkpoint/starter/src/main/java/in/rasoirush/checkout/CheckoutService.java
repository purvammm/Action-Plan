package in.rasoirush.checkout;

import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

import org.apache.kafka.clients.producer.ProducerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Places an order: OrderPlaced reserves its stock (StockListener), then PaySetu takes the money.
 * This is the flow that charged Ananya twice and left stock reserved for orders that were never paid.
 */
@Service
public class CheckoutService {

    record OrderPlaced(String orderId, String store, String sku, int quantity) {}

    record OrderCancelled(String orderId, String reason) {}

    private final JdbcClient jdbc;
    private final KafkaTemplate<String, String> kafka;
    private final PaySetuClient paySetu;
    private final Faults faults;
    private final JsonMapper json;

    CheckoutService(JdbcClient jdbc, KafkaTemplate<String, String> kafka, PaySetuClient paySetu, Faults faults, JsonMapper json) {
        this.jdbc = jdbc;
        this.kafka = kafka;
        this.paySetu = paySetu;
        this.faults = faults;
        this.json = json;
    }

    /** Returns CONFIRMED or CANCELLED. */
    @Transactional
    public String place(PlaceOrder o) {
        jdbc.sql("insert into orders (order_id, vpa, amount, status) values (?, ?, ?, 'PENDING')")
                .params(o.orderId(), o.vpa(), o.amount()).update();
        send("OrderPlaced", o.orderId(), json.writeValueAsString(new OrderPlaced(o.orderId(), o.store(), o.sku(), o.quantity())));
        faults.afterEvent(o.orderId());
        String result = paySetu.charge(o.orderId(), o.vpa(), o.amount(), null);
        String status = "CAPTURED".equals(result) ? "CONFIRMED" : "CANCELLED";
        jdbc.sql("update orders set status = ? where order_id = ?").params(status, o.orderId()).update();
        return status;
    }

    private void send(String eventType, String key, String payload) {
        var record = new ProducerRecord<>("order-events", key, payload);
        record.headers().add("event-id", UUID.randomUUID().toString().getBytes(StandardCharsets.UTF_8));
        record.headers().add("event-type", eventType.getBytes(StandardCharsets.UTF_8));
        try {
            kafka.send(record).get(10, TimeUnit.SECONDS);
        } catch (Exception e) {
            throw new IllegalStateException("could not publish " + eventType + " for " + key, e);
        }
    }
}
