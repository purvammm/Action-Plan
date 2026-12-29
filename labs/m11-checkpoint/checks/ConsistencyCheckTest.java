package in.rasoirush.checkout.check;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BooleanSupplier;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.client.ResponseDefinitionBuilder;
import com.github.tomakehurst.wiremock.extension.ResponseDefinitionTransformerV2;
import com.github.tomakehurst.wiremock.http.ResponseDefinition;
import com.github.tomakehurst.wiremock.stubbing.ServeEvent;
import in.rasoirush.checkout.CheckoutApplication;
import in.rasoirush.checkout.CheckoutService;
import in.rasoirush.checkout.Faults;
import in.rasoirush.checkout.PlaceOrder;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * verify.sh's own check, independent of your tests: it copies this file into the project for one run.
 * It injects the four failures into your CheckoutService and StockListener and measures the damage.
 */
@SpringBootTest(classes = CheckoutApplication.class, properties = { "spring.main.banner-mode=off", "logging.level.root=WARN",
        "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR", "logging.level.org.springframework.kafka.listener=ERROR" })
class ConsistencyCheckTest {

    private static final Path CSV = Path.of("target", "lab-report", "consistency.csv");
    private static final AtomicInteger NEXT = new AtomicInteger((int) (System.currentTimeMillis() / 1000 % 900) * 1000 + 7);
    private static final Sandbox PAYSETU = new Sandbox();

    @DynamicPropertySource
    static void paySetu(DynamicPropertyRegistry registry) {
        registry.add("paysetu.base-url", PAYSETU::baseUrl);
    }

    @Autowired CheckoutService checkout;
    @Autowired Faults faults;
    @Autowired JdbcClient jdbc;
    @Autowired Environment env;

    @Test
    void dualWrite() throws Exception {
        PlaceOrder order = order("ananya@upi");
        faults.crashAfterEventOf(order.orderId());
        String status = place(order);
        Thread.sleep(2500);
        report("dual_write_status", status);
        report("dual_write_order_exists", count("select count(*) from orders where order_id = ?", order.orderId()));
        report("dual_write_reservations", reservations(order.orderId()));
        assertThat(reservations(order.orderId())).as("reservations for an order that rolled back").isZero();
    }

    @Test
    void relayCrash() throws Exception {
        faults.crashRelay(1);
        PlaceOrder order = order("ananya@upi");
        String status = place(order);
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0);
        Thread.sleep(2000);
        int outboxRows = count("select count(*) from outbox where aggregate_id = ?", order.orderId());
        report("relay_status", status);
        report("relay_outbox_rows", outboxRows);
        report("relay_crashes_left", faults.relayCrashesLeft());
        report("relay_reservations", reservations(order.orderId()));
        faults.crashRelay(0);
        assertThat(outboxRows).as("outbox rows for the order").isPositive();
        assertThat(reservations(order.orderId())).as("reservations after the relay published twice").isEqualTo(1);
    }

    @Test
    void duplicateDelivery() throws Exception {
        PlaceOrder order = order("ananya@upi");
        String status = place(order);
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0);
        int copies = deliverAgain(order.orderId());
        Thread.sleep(2500);
        report("duplicate_status", status);
        report("duplicate_copies", copies);
        report("duplicate_reservations", reservations(order.orderId()));
        assertThat(reservations(order.orderId())).as("reservations after one event arrived twice").isEqualTo(1);
    }

    @Test
    void paymentTimeout() {
        PlaceOrder order = order("slow.payer@upi");
        String status = place(order);
        report("timeout_status", status);
        report("timeout_requests", PAYSETU.requests(order.orderId()));
        report("timeout_debits", PAYSETU.debits(order.orderId()));
        assertThat(PAYSETU.debits(order.orderId())).as("PaySetu debits after a timeout and a retry").isEqualTo(1);
        assertThat(status).isEqualTo("CONFIRMED");
    }

    @Test
    void compensation() {
        PlaceOrder order = order("blocked.payer@upi");
        String status = place(order);
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0 && held(order.orderId()) == 0);
        report("decline_status", status);
        report("decline_reservations", reservations(order.orderId()));
        report("decline_held_units", held(order.orderId()));
        assertThat(status).isEqualTo("CANCELLED");
        assertThat(held(order.orderId())).as("units still held for a declined order").isZero();
    }

    private static PlaceOrder order(String vpa) {
        return new PlaceOrder("RR-BLR-2027-" + String.format("%06d", 100_000 + NEXT.addAndGet(13) % 900_000), vpa,
                "BLR-HSR", "RR-SKU-0107", 2, new BigDecimal("190.00"));
    }

    private String place(PlaceOrder order) {
        try {
            return checkout.place(order);
        } catch (RuntimeException e) {
            return "FAILED";
        }
    }

    private int count(String sql, String orderId) {
        return jdbc.sql(sql).param(orderId).query(Integer.class).single();
    }

    private int reservations(String orderId) {
        return count("select count(*) from reservation where order_id = ?", orderId);
    }

    private int held(String orderId) {
        return count("select coalesce(sum(quantity), 0)::int from reservation where order_id = ? and status = 'RESERVED'", orderId);
    }

    private int deliverAgain(String orderId) throws Exception {
        String bootstrap = env.getProperty("spring.kafka.bootstrap-servers", "localhost:9092");
        Properties c = new Properties();
        c.put(ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        c.put(ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        c.put(ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class.getName());
        Properties p = new Properties();
        p.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap);
        p.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        p.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
        int copies = 0;
        try (var consumer = new KafkaConsumer<String, String>(c); var producer = new KafkaProducer<String, String>(p)) {
            List<TopicPartition> partitions = consumer.partitionsFor("order-events").stream()
                    .map(x -> new TopicPartition(x.topic(), x.partition())).toList();
            consumer.assign(partitions);
            consumer.seekToBeginning(partitions);
            long deadline = System.nanoTime() + Duration.ofSeconds(10).toNanos();
            while (System.nanoTime() < deadline && copies == 0) {
                for (ConsumerRecord<String, String> r : consumer.poll(Duration.ofMillis(300))) {
                    if (r.value() != null && r.value().contains("\"" + orderId + "\"") && r.value().contains("\"quantity\"")) {
                        producer.send(new ProducerRecord<>(r.topic(), null, r.key(), r.value(), r.headers())).get();
                        copies++;
                    }
                }
            }
        }
        return copies;
    }

    private static boolean waitFor(Duration timeout, BooleanSupplier condition) {
        long deadline = System.nanoTime() + timeout.toNanos();
        while (!condition.getAsBoolean() && System.nanoTime() < deadline) {
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return condition.getAsBoolean();
    }

    private static synchronized void report(String key, Object value) {
        try {
            Files.createDirectories(CSV.getParent());
            if (Files.notExists(CSV)) {
                Files.writeString(CSV, "check,value\n");
            }
            Files.writeString(CSV, key + "," + value + "\n", StandardOpenOption.APPEND);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    /** PaySetu: dedup by Idempotency-Key, a journal of debits; slow.payer answers after 1.5 s, blocked.payer is declined. */
    static final class Sandbox implements ResponseDefinitionTransformerV2 {

        private final JsonMapper json = JsonMapper.builder().build();
        private final Map<String, String> byKey = new ConcurrentHashMap<>();
        private final Map<String, List<String>> debits = new ConcurrentHashMap<>();
        private final Map<String, AtomicInteger> requests = new ConcurrentHashMap<>();
        private final WireMockServer server;

        Sandbox() {
            server = new WireMockServer(options().dynamicPort().http2PlainDisabled(true).extensions(this));
            server.start();
            server.stubFor(post("/paysetu/v1/charges").willReturn(aResponse().withTransformers(getName())));
        }

        String baseUrl() {
            return "http://localhost:" + server.port();
        }

        int debits(String orderId) {
            return debits.getOrDefault(orderId, List.of()).size();
        }

        int requests(String orderId) {
            return requests.getOrDefault(orderId, new AtomicInteger()).get();
        }

        @Override
        public String getName() {
            return "paysetu-check";
        }

        @Override
        public boolean applyGlobally() {
            return false;
        }

        @Override
        public ResponseDefinition transform(ServeEvent event) {
            String key = event.getRequest().getHeader("Idempotency-Key");
            JsonNode body = json.readTree(event.getRequest().getBodyAsString());
            String orderId = body.get("orderId").asString();
            String vpa = body.get("vpa").asString();
            requests.computeIfAbsent(orderId, o -> new AtomicInteger()).incrementAndGet();
            if (key != null && byKey.containsKey(key)) {
                return answer(byKey.get(key), 0);
            }
            String status = vpa.equals("blocked.payer@upi") ? "DECLINED" : "CAPTURED";
            if (status.equals("CAPTURED")) {
                debits.computeIfAbsent(orderId, o -> new CopyOnWriteArrayList<>()).add("PSU-" + System.nanoTime());
            }
            if (key != null) {
                byKey.put(key, status);
            }
            return answer(status, vpa.equals("slow.payer@upi") ? 1500 : 0);
        }

        private static ResponseDefinition answer(String status, int delay) {
            var response = ResponseDefinitionBuilder.responseDefinition().withStatus(status.equals("DECLINED") ? 402 : 201)
                    .withHeader("Content-Type", "application/json").withBody("{\"status\":\"" + status + "\"}");
            return (delay > 0 ? response.withFixedDelay(delay) : response).build();
        }
    }
}
