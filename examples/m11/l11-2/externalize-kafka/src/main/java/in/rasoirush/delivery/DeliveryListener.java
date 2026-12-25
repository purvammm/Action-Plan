package in.rasoirush.delivery;

import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicInteger;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

@Component
public class DeliveryListener {

    public static final AtomicInteger RECEIVED = new AtomicInteger();
    private final JsonMapper mapper = JsonMapper.builder().build();   // a plain Jackson 3 mapper

    public boolean failsOnUnknownProperties() {
        return mapper.isEnabled(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
    }

    @KafkaListener(id = "delivery", topics = "order-events", groupId = "delivery-service")
    void on(ConsumerRecord<String, String> record) {
        System.out.println("  [delivery] partition " + record.partition() + " offset " + record.offset()
                + " key " + record.key());
        record.headers().forEach(h -> System.out.println("  [delivery]   header " + h.key() + " = "
                + new String(h.value(), StandardCharsets.UTF_8)));
        System.out.println("  [delivery]   value " + record.value());
        try {
            OrderPlacedV1 event = mapper.readValue(record.value(), OrderPlacedV1.class);
            System.out.println("  [delivery]   read as v1: " + event);
        } catch (Exception e) {
            System.out.println("  [delivery]   cannot read as v1: " + e.getClass().getSimpleName() + ": "
                    + e.getMessage().lines().findFirst().orElse(""));
        }
        RECEIVED.incrementAndGet();
    }
}
