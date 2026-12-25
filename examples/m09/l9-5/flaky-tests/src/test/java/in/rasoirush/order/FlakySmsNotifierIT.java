package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class FlakySmsNotifierIT {

    SmsNotifier notifier = new SmsNotifier(Long.getLong("sms.latency.ms"));

    @Test
    void customerIsTexted() throws InterruptedException {
        notifier.orderDispatched("RR-PNQ-2027-000123");
        Thread.sleep(500);   // "long enough" on the laptop where this was written
        assertThat(notifier.sent()).containsExactly("RR-PNQ-2027-000123");
    }
}
