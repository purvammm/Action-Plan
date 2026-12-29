package in.rasoirush.checkout;

import java.nio.charset.StandardCharsets;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The stock side: reserves the units of every OrderPlaced it receives. */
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
        JsonNode event = json.readTree(record.value());
        String type = new String(record.headers().lastHeader("event-type").value(), StandardCharsets.UTF_8);
        String orderId = event.get("orderId").asString();
        if (type.equals("OrderPlaced")) {
            String store = event.get("store").asString(), sku = event.get("sku").asString();
            int quantity = event.get("quantity").asInt();
            jdbc.sql("update stock set reserved = reserved + ? where store = ? and sku = ?").params(quantity, store, sku).update();
            jdbc.sql("insert into reservation (order_id, store, sku, quantity, status) values (?, ?, ?, ?, 'RESERVED')")
                    .params(orderId, store, sku, quantity).update();
        }
    }
}
