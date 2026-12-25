package in.rasoirush.order;

import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

@RestController
@ConditionalOnProperty(name = "rr.service", havingValue = "order")
class OrderController {

    private static final Logger log = LoggerFactory.getLogger(OrderController.class);
    private final RestClient inventory;
    private final KafkaTemplate<String, String> kafka;
    private final ObservationRegistry observations;

    // The auto-configured builder carries the ObservationRegistry: that is what adds traceparent
    OrderController(RestClient.Builder builder, @Value("${inventory.base-url}") String inventoryUrl,
            KafkaTemplate<String, String> kafka, ObservationRegistry observations) {
        this.inventory = builder.baseUrl(inventoryUrl).build();
        this.kafka = kafka;
        this.observations = observations;
    }

    @PostMapping("/orders")
    Map<String, String> place(@RequestBody Map<String, String> order) {
        String orderId = order.get("orderId");
        return Observation.createNotStarted("order.place", observations)
                .lowCardinalityKeyValue("store", order.get("store"))          // a metric tag: few values
                .highCardinalityKeyValue("order.id", orderId)                  // a span attribute only
                .observe(() -> {
                    log.info("placing {}", orderId);
                    inventory.post().uri("/reservations").body(order).retrieve().toBodilessEntity();
                    kafka.send("order-events", orderId, "{\"orderId\":\"" + orderId + "\"}").join();
                    return Map.of("orderId", orderId, "status", "PLACED");
                });
    }
}
