package in.rasoirush.notification;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.kafka.support.KafkaHeaders;

/** What the DefaultErrorHandler retries, how far apart, and what it sends to the DLT at once. */
@NotificationTest
class ErrorHandlingTest {

    @Autowired Topics topics;
    @Autowired ScriptedSmsGateway sms;
    @Autowired JdbcClient jdbc;

    @Test
    void aShortSmsProviderOutageIsRetriedWithBackOffNotLost() {
        String orderId = "RR-BLR-2027-" + Ids.six();
        String phone = "+919000" + Ids.six();
        // Longer than Boot's default handler keeps trying: 10 attempts without delay, each about one poll apart
        sms.unavailableFor(phone, Duration.ofSeconds(6));

        try (var dlt = topics.watchDlt()) {
            topics.send(orderId, Topics.orderPlaced(Topics.newEventId(), orderId, phone));
            long deadline = System.nanoTime() + Duration.ofSeconds(25).toNanos();
            while (smsFor(orderId) == 0 && dlt.find(orderId, Duration.ofMillis(200)).isEmpty() && System.nanoTime() < deadline) {
                // the SMS arrives after the back-off, or the record ends on the DLT, or Boot's default skips it
            }

            List<Long> attempts = sms.attemptsFor(phone);
            long spanMillis = attempts.size() < 2 ? 0 : (attempts.getLast() - attempts.getFirst()) / 1_000_000;
            LabReport.put("blip_attempts", attempts.size());
            LabReport.put("blip_span_ms", spanMillis);
            LabReport.put("blip_sms", smsFor(orderId));
            System.out.printf(">> SMS provider down 6 s for %s: %d attempts over %d ms, %d SMS%n", orderId, attempts.size(),
                    spanMillis, smsFor(orderId));

            assertThat(smsFor(orderId)).as("SMS rows after a 6 s provider outage").isEqualTo(1);
            assertThat(spanMillis).as("milliseconds between the first and the last attempt").isGreaterThanOrEqualTo(6000);
        }
    }

    @Test
    void anInvalidPhoneNumberGoesToTheDltWithoutRetries() {
        String orderId = "RR-HYD-2027-" + Ids.six();

        try (var dlt = topics.watchDlt()) {
            long start = System.nanoTime();
            topics.send(orderId, Topics.orderPlaced(Topics.newEventId(), orderId, "98765"));
            var dead = dlt.find(orderId, Duration.ofSeconds(10)).orElse(null);
            long millis = (System.nanoTime() - start) / 1_000_000;

            LabReport.put("invalid_phone_on_dlt", dead != null);
            LabReport.put("invalid_phone_dlt_ms", millis);
            assertThat(dead).as("the invalid-phone record on order-events-dlt").isNotNull();
            System.out.printf(">> invalid phone for %s: on order-events-dlt after %d ms, cause %s%n", orderId, millis,
                    PoisonPillTest.simpleName(PoisonPillTest.header(dead, KafkaHeaders.DLT_EXCEPTION_CAUSE_FQCN)));
            assertThat(PoisonPillTest.header(dead, KafkaHeaders.DLT_EXCEPTION_CAUSE_FQCN)).endsWith("InvalidPhoneNumberException");
            assertThat(millis).as("milliseconds until the invalid-phone record reached the DLT").isLessThan(5000);
        }
    }

    private int smsFor(String orderId) {
        return jdbc.sql("select count(*) from sms_log where order_id = ?").param(orderId).query(Integer.class).single();
    }
}
