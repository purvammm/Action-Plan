package in.rasoirush.checkout;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import java.util.Properties;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BooleanSupplier;

import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.core.ProducerFactory;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/** What every test of the practical needs: the app, PaySetu's sandbox, fault switches and some SQL. */
@SpringBootTest(properties = { "spring.main.banner-mode=off", "logging.level.root=WARN",
        "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR", "logging.level.org.springframework.kafka.listener=ERROR" })
@Import(TestcontainersConfiguration.class)
abstract class CheckoutTestBase {

    private static final AtomicInteger NEXT = new AtomicInteger((int) (System.currentTimeMillis() / 1000 % 900) * 1000);

    @DynamicPropertySource
    static void paySetu(DynamicPropertyRegistry registry) {
        registry.add("paysetu.base-url", PaySetuStub.INSTANCE::baseUrl);
    }

    @Autowired protected CheckoutService checkout;
    @Autowired protected Faults faults;
    @Autowired protected JdbcClient jdbc;
    @Autowired protected KafkaTemplate<String, String> kafka;
    @Autowired protected ProducerFactory<String, String> producers;

    protected static PlaceOrder order(String vpa) {
        return new PlaceOrder("RR-PNQ-2027-" + String.format("%06d", 100_000 + NEXT.incrementAndGet() % 900_000), vpa,
                "PNQ-BANER", "RR-SKU-0042", 2, new BigDecimal("60.00"));
    }

    /** checkout.place, or "FAILED" when it threw. */
    protected String place(PlaceOrder order) {
        try {
            return checkout.place(order);
        } catch (RuntimeException e) {
            return "FAILED";
        }
    }

    protected int reservations(String orderId) {
        return jdbc.sql("select count(*) from reservation where order_id = ?").param(orderId).query(Integer.class).single();
    }

    protected int heldUnits(String orderId) {
        return jdbc.sql("select coalesce(sum(quantity), 0) from reservation where order_id = ? and status = 'RESERVED'")
                .param(orderId).query(Integer.class).single();
    }

    protected boolean orderExists(String orderId) {
        return jdbc.sql("select count(*) from orders where order_id = ?").param(orderId).query(Integer.class).single() == 1;
    }

    protected int paySetuDebits(String orderId) {
        return PaySetuStub.INSTANCE.debits(orderId);
    }

    /** Publishes exact copies (key, value, headers) of the records for this order already on order-events. */
    protected int deliverAgain(String orderId) throws Exception {
        Properties config = new Properties();
        config.putAll(producers.getConfigurationProperties());
        config.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        config.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        config.keySet().removeIf(k -> k.toString().startsWith("key.serializer") || k.toString().startsWith("value.serializer"));
        int copies = 0;
        try (var consumer = new KafkaConsumer<String, String>(config)) {
            List<TopicPartition> partitions = consumer.partitionsFor("order-events").stream()
                    .map(p -> new TopicPartition(p.topic(), p.partition())).toList();
            consumer.assign(partitions);
            consumer.seekToBeginning(partitions);
            long deadline = System.nanoTime() + Duration.ofSeconds(10).toNanos();
            while (System.nanoTime() < deadline && copies == 0) {
                for (ConsumerRecord<String, String> r : consumer.poll(Duration.ofMillis(300))) {
                    if (r.value() != null && r.value().contains("\"" + orderId + "\"")) {
                        kafka.send(new ProducerRecord<>(r.topic(), null, r.key(), r.value(), r.headers())).get();
                        copies++;
                    }
                }
            }
        }
        return copies;
    }

    protected static boolean waitFor(Duration timeout, BooleanSupplier condition) {
        long deadline = System.nanoTime() + timeout.toNanos();
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                return false;
            }
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return true;
    }
}
