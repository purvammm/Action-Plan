package in.rasoirush.notification;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;
import java.util.function.BooleanSupplier;

import org.apache.kafka.clients.admin.Admin;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.ByteArraySerializer;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.kafka.core.KafkaAdmin;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import org.springframework.stereotype.Component;

// Plays order-service: publishes six records, one of them malformed, then reports what happened.
@Component
class BlockingRetriesDemo implements ApplicationRunner {

    private final KafkaTemplate<Object, Object> json;
    private final KafkaTemplate<Object, Object> raw;
    private final OrderPlacedListener listener;
    private final DltInspector dlt;
    private final KafkaAdmin admin;

    BlockingRetriesDemo(KafkaTemplate<Object, Object> json, ProducerFactory<Object, Object> producerFactory,
            OrderPlacedListener listener, DltInspector dlt, KafkaAdmin admin) {
        this.json = json;
        this.raw = new KafkaTemplate<>(producerFactory,
                Map.of(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, ByteArraySerializer.class));
        this.listener = listener;
        this.dlt = dlt;
        this.admin = admin;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        send("RR-PNQ-2027-000123", "Ananya", "+919000000123", "60.00");
        send("RR-BLR-2027-000124", "Rohan", "+919000000124", "90.00");
        raw.send("order-events", "RR-PNQ-2027-000125",
                "{\"orderId\":\"RR-PNQ-2027-000125\",\"customer\":\"Ananya\",".getBytes(StandardCharsets.UTF_8)).get();
        send("RR-PNQ-2027-000126", "Ananya", "+919000000123", "45.00");
        send("RR-HYD-2027-000131", "Meera", "98765", "30.00");
        send("RR-BLR-2027-000127", "Rohan", "+919000000124", "120.00");

        await(() -> dlt.dead.size() == 3 && listener.timeline.stream().anyMatch(l -> l.contains("000127")));
        System.out.println("== notification-service, one partition, DefaultErrorHandler(FixedBackOff(500 ms, 2 retries))");
        listener.timeline.forEach(System.out::println);
        System.out.println("== order-events-dlt");
        dlt.dead.forEach(System.out::println);

        Thread.sleep(1000);                  // let the container commit the last offset
        try (Admin client = Admin.create(admin.getConfigurationProperties())) {
            client.listConsumerGroupOffsets("notification-service").partitionsToOffsetAndMetadata().get()
                    .forEach((partition, offset) -> System.out.println(
                            "committed offset for notification-service on " + partition + ": " + offset.offset()));
        }
    }

    private void send(String orderId, String customer, String phone, String total) throws Exception {
        json.send("order-events", orderId, new OrderPlaced(UUID.nameUUIDFromBytes(orderId.getBytes()).toString(),
                orderId, customer, phone, new BigDecimal(total))).get();
    }

    private static void await(BooleanSupplier condition) throws InterruptedException {
        long deadline = System.nanoTime() + 60_000_000_000L;
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                throw new IllegalStateException("timed out waiting");
            }
            Thread.sleep(50);
        }
    }
}
