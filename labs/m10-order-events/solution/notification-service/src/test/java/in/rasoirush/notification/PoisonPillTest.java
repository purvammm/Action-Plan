package in.rasoirush.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.apache.kafka.common.header.Header;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.support.KafkaHeaders;

/** Truncated JSON from a buggy producer release must not stop the partition or vanish. */
@NotificationTest
class PoisonPillTest {

    @Autowired Topics topics;
    @Autowired JdbcClient jdbc;

    @Test
    void aPoisonMessageReachesTheDltWithItsHeadersAndTheNextRecordStillGetsItsSms() {
        String poisonKey = "RR-PNQ-2027-" + Ids.six();
        String nextOrder = "RR-BLR-2027-" + Ids.six();
        byte[] poison = ("{\"eventId\":\"" + Topics.newEventId() + "\",\"orderId\":\"" + poisonKey + "\",\"customer\":\"Ana")
                .getBytes(StandardCharsets.UTF_8);

        try (var dlt = topics.watchDlt()) {
            topics.send(poisonKey, poison, Map.of("event-type", "OrderPlaced", "producer", "order-service 0.1.0-SNAPSHOT"));
            topics.send(nextOrder, Topics.orderPlaced(Topics.newEventId(), nextOrder, "+919000000124"));

            ConsumerRecord<String, byte[]> dead = dlt.find(poisonKey, Duration.ofSeconds(15)).orElse(null);
            await().atMost(Duration.ofSeconds(20)).until(() -> smsFor(nextOrder) == 1);

            LabReport.put("poison_on_dlt", dead != null);
            assertThat(dead).as("the poison message on order-events-dlt").isNotNull();
            LabReport.put("poison_bytes_kept", java.util.Arrays.equals(dead.value(), poison));
            LabReport.put("poison_headers_kept", "event-type=" + header(dead, "event-type") + " producer=" + header(dead, "producer"));
            LabReport.put("poison_exception", simpleName(header(dead, KafkaHeaders.DLT_EXCEPTION_FQCN)));
            LabReport.put("poison_next_sms", smsFor(nextOrder));
            System.out.printf(">> poison %s: on %s partition %d, original headers event-type=%s producer=%s, %s=%s%n",
                    poisonKey, dead.topic(), dead.partition(), header(dead, "event-type"), header(dead, "producer"),
                    KafkaHeaders.DLT_EXCEPTION_FQCN, header(dead, KafkaHeaders.DLT_EXCEPTION_FQCN));

            assertThat(dead.value()).as("the original bytes").isEqualTo(poison);
            assertThat(header(dead, "event-type")).isEqualTo("OrderPlaced");
            assertThat(header(dead, "producer")).isEqualTo("order-service 0.1.0-SNAPSHOT");
            assertThat(header(dead, KafkaHeaders.DLT_ORIGINAL_TOPIC)).isEqualTo("order-events");
            assertThat(header(dead, KafkaHeaders.DLT_EXCEPTION_FQCN)).endsWith("DeserializationException");
            assertThat(smsFor(nextOrder)).as("SMS for the record after the poison message").isEqualTo(1);
        }
    }

    private int smsFor(String orderId) {
        return jdbc.sql("select count(*) from sms_log where order_id = ?").param(orderId).query(Integer.class).single();
    }

    static String header(ConsumerRecord<?, ?> record, String name) {
        Header header = record.headers().lastHeader(name);
        return header == null ? null : new String(header.value(), StandardCharsets.UTF_8);
    }

    static String simpleName(String fqcn) {
        return fqcn == null ? "none" : fqcn.substring(fqcn.lastIndexOf('.') + 1);
    }
}
