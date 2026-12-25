package in.rasoirush.checkout.payment;

import in.rasoirush.checkout.timing.Timed;

import java.math.BigDecimal;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** For performance tests: a stub that answers after a fixed delay, like a slow UPI sandbox. */
@Component
@Profile("perf")   // STEP 3: only when the perf profile is active
class DelayedPaySetuClient implements PaySetuClient {

    private final Duration delay;

    DelayedPaySetuClient(@Value("${rasoi.paysetu.stub-delay-ms}") long delayMs) {
        this.delay = Duration.ofMillis(delayMs);
    }

    @Timed
    @Override
    public String collect(String orderId, BigDecimal amount) {
        try {
            Thread.sleep(delay);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("interrupted while waiting for PaySetu", e);
        }
        return "STUB-" + orderId.substring(orderId.lastIndexOf('-') + 1);
    }

    Duration delay() {
        return delay;
    }
}
