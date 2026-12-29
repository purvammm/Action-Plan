package in.rasoirush.notification;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Kafka delivers the same event more than once; the customer gets one SMS. */
@NotificationTest
class IdempotentConsumerTest {

    @Autowired Topics topics;
    @Autowired JdbcClient jdbc;

    @Test
    void theSameEventDeliveredThreeTimesSendsOneSms() {
        String orderId = "RR-PNQ-2027-" + Ids.six();
        String marker = "RR-PNQ-2027-" + Ids.six();
        String event = Topics.orderPlaced(Topics.newEventId(), orderId, "+919000000123");

        // order-service resent after a lost acknowledgement, twice: three records, one event ID
        topics.send(orderId, event);
        topics.send(orderId, event);
        topics.send(orderId, event);
        // a later record on the same partition: once its SMS exists, all three copies have been handled
        topics.send(marker, Topics.orderPlaced(Topics.newEventId(), marker, "+919000000123"));
        await().atMost(Duration.ofSeconds(20)).until(() -> smsFor(marker) == 1);

        int sms = smsFor(orderId);
        LabReport.put("duplicate_deliveries", 3);
        LabReport.put("duplicate_sms", sms);
        System.out.printf(">> one event delivered 3 times for %s: %d SMS%n", orderId, sms);
        assertThat(sms).as("SMS rows for one event delivered three times").isEqualTo(1);
    }

    private int smsFor(String orderId) {
        return jdbc.sql("select count(*) from sms_log where order_id = ?").param(orderId).query(Integer.class).single();
    }
}
