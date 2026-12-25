package in.rasoirush.inventory;

import java.util.concurrent.atomic.AtomicInteger;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

// inventory-service reserves stock for each OrderPlaced, once per event (an inbox table)
@Component
public class ReservationListener {

    public static final AtomicInteger seen = new AtomicInteger();
    private final JdbcClient jdbc;
    private final JsonMapper json;

    ReservationListener(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    @KafkaListener(id = "inventory", topics = "order-events", groupId = "inventory-service")
    @Transactional
    public void on(ConsumerRecord<String, String> record) {
        String eventId = json.readTree(record.value()).get("eventId").asString();   // minted once, by the producer
        int fresh = jdbc.sql("insert into inbox (consumer, event_id) values ('inventory-service', ?::uuid) on conflict do nothing")
                .param(eventId).update();
        String outcome;
        if (fresh == 1) {
            jdbc.sql("insert into reservation (order_id) values (?)").param(record.key()).update();
            outcome = "reserved stock";
        } else {
            outcome = "duplicate event, skipped";
        }
        System.out.printf("  [inventory] offset %d key %s event %s...: %s%n", record.offset(), record.key(),
                eventId.substring(0, 8), outcome);
        seen.incrementAndGet();
    }
}
