package in.rasoirush.checkout;

import java.nio.charset.StandardCharsets;
import java.util.UUID;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The stock side: reserves for OrderPlaced, releases for OrderCancelled, once per event. */
@Component
class StockListener {

    private final JdbcClient jdbc;
    private final JsonMapper json;

    StockListener(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @KafkaListener(id = "stock", topics = "order-events", groupId = "inventory")
    @Transactional
    public void on(ConsumerRecord<String, String> record) {
        UUID eventId = UUID.fromString(new String(record.headers().lastHeader("event-id").value(), StandardCharsets.UTF_8));
        int fresh = jdbc.sql("insert into inbox (event_id) values (?) on conflict do nothing").param(eventId).update();
        if (fresh == 0) {
            return;                                                     // the same event again: done before
        }
        JsonNode event = json.readTree(record.value());
        String type = new String(record.headers().lastHeader("event-type").value(), StandardCharsets.UTF_8);
        String orderId = event.get("orderId").asString();
        if (type.equals("OrderPlaced")) {
            String store = event.get("store").asString(), sku = event.get("sku").asString();
            int quantity = event.get("quantity").asInt();
            jdbc.sql("update stock set reserved = reserved + ? where store = ? and sku = ?").params(quantity, store, sku).update();
            jdbc.sql("insert into reservation (order_id, store, sku, quantity, status) values (?, ?, ?, ?, 'RESERVED')")
                    .params(orderId, store, sku, quantity).update();
        } else if (type.equals("OrderCancelled")) {
            jdbc.sql("""
                    update stock s set reserved = s.reserved - r.quantity from reservation r
                    where r.order_id = ? and r.status = 'RESERVED' and s.store = r.store and s.sku = r.sku""").param(orderId).update();
            jdbc.sql("update reservation set status = 'RELEASED' where order_id = ? and status = 'RESERVED'").param(orderId).update();
        }
    }
}
