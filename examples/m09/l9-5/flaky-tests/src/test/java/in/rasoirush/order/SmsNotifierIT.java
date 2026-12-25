package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import org.junit.jupiter.api.Test;

class SmsNotifierIT {

    SmsNotifier notifier = new SmsNotifier(Long.getLong("sms.latency.ms"));

    @Test
    void customerIsTexted() {
        notifier.orderDispatched("RR-PNQ-2027-000123");
        await().atMost(Duration.ofSeconds(5))   // a ceiling, not a wait: polls every 100 ms by default
               .untilAsserted(() -> assertThat(notifier.sent()).containsExactly("RR-PNQ-2027-000123"));
    }
}
