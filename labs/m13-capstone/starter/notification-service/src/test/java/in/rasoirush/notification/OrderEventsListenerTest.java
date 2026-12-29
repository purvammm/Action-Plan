package in.rasoirush.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.kafka.autoconfigure.KafkaProperties;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

// A topic of its own per run, so the platform's notification-service never sees test events.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE, properties = {
        "spring.flyway.default-schema=notification_test", "spring.datasource.hikari.schema=notification_test",
        "spring.kafka.consumer.group-id=notification-test"})
@Import(TestcontainersConfiguration.class)
class OrderEventsListenerTest {

    @Autowired
    KafkaTemplate<String, String> kafka;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    KafkaProperties kafkaProperties;

    static final String topic = "order-events-test-" + UUID.randomUUID();

    @DynamicPropertySource
    static void topic(DynamicPropertyRegistry registry) {
        registry.add("rr.topics.order-events", () -> topic);
    }

    @Test
    void aRedeliveredEventSendsOneSmsAndAPoisonMessageGoesToTheDeadLetterTopic() throws Exception {
        String order = "RR-PNQ-TEST-" + UUID.randomUUID().toString().substring(0, 8);
        String event = """
                {"eventId": "%s", "eventType": "OrderConfirmed", "orderId": "%s", "customerId": "ananya"}"""
                .formatted(UUID.randomUUID(), order);

        kafka.send(topic, order, event).get();
        kafka.send(topic, order, "this is not JSON").get();
        kafka.send(topic, order, event).get();        // the relay published it again after a crash

        await().atMost(Duration.ofSeconds(20)).untilAsserted(() -> assertThat(notifications(order)).isEqualTo(1));
        Thread.sleep(500);
        assertThat(notifications(order)).isEqualTo(1);
        assertThat(deadLetters()).containsExactly("this is not JSON");
    }

    private int notifications(String order) {
        return jdbc.sql("select count(*) from notification where order_id = ?").param(order).query(Integer.class).single();
    }

    private List<String> deadLetters() {
        Map<String, Object> config = Map.of(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, String.join(",", kafkaProperties.getBootstrapServers()),
                ConsumerConfig.GROUP_ID_CONFIG, "dlt-check-" + UUID.randomUUID(),
                ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest");
        try (var consumer = new KafkaConsumer<>(config, new StringDeserializer(), new StringDeserializer())) {
            consumer.subscribe(List.of(topic + "-dlt"));
            long until = System.currentTimeMillis() + 15_000;
            while (System.currentTimeMillis() < until) {
                var records = consumer.poll(Duration.ofMillis(500));
                if (!records.isEmpty()) {
                    return java.util.stream.StreamSupport.stream(records.spliterator(), false).map(r -> r.value()).toList();
                }
            }
            return List.of();
        }
    }
}
