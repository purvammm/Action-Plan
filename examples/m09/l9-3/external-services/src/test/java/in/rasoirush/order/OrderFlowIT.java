package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.redis.autoconfigure.DataRedisConnectionDetails;
import org.springframework.boot.jdbc.autoconfigure.JdbcConnectionDetails;
import org.springframework.boot.kafka.autoconfigure.KafkaConnectionDetails;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.core.ConsumerFactory;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@Import(ContainersConfig.class)   // containers on a laptop; nothing when RR_EXTERNAL_SERVICES=true
@TestMethodOrder(MethodOrderer.MethodName.class)
class OrderFlowIT {

    @Autowired MockMvcTester mvc;
    @Autowired JdbcClient jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired ConsumerFactory<String, String> consumers;

    @Test
    void connectionDetailsInUse(@Autowired JdbcConnectionDetails db, @Autowired DataRedisConnectionDetails cache,
                                @Autowired KafkaConnectionDetails kafka) {
        System.out.println(">> " + db.getClass().getSimpleName() + ": " + db.getJdbcUrl());
        System.out.println(">> " + cache.getClass().getSimpleName() + ": " + cache.getStandalone().getHost()
                + ":" + cache.getStandalone().getPort());
        System.out.println(">> " + kafka.getClass().getSimpleName() + ": " + kafka.getBootstrapServers());
    }

    @Test
    void placedOrderIsStoredCachedAndPublished() {
        assertThat(mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).content("""
                {"orderNumber": "RR-PNQ-2027-000123", "customer": "Ananya", "total": 85.00}"""))
                .hasStatus(HttpStatus.CREATED);

        String status = jdbc.sql("select status from orders where order_number = ?")
                .param("RR-PNQ-2027-000123").query(String.class).single();
        System.out.println(">> PostgreSQL row: " + status);

        assertThat(mvc.get().uri("/orders/RR-PNQ-2027-000123")).hasStatusOk();
        System.out.println(">> Redis key orders::RR-PNQ-2027-000123 exists: " + redis.hasKey("orders::RR-PNQ-2027-000123"));

        List<ConsumerRecord<String, String>> seen = new ArrayList<>();
        try (Consumer<String, String> consumer = consumers.createConsumer("order-flow-it", null)) {
            consumer.subscribe(List.of("order-events"));
            await().atMost(Duration.ofSeconds(20))
                    .untilAsserted(() -> {
                        consumer.poll(Duration.ofMillis(200)).forEach(seen::add);
                        assertThat(seen).isNotEmpty();
                    });
        }
        System.out.println(">> Kafka order-events: key=" + seen.getFirst().key() + " value=" + seen.getFirst().value());
        assertThat(seen.getFirst().value()).contains("\"type\":\"OrderPlaced\"");
    }
}
