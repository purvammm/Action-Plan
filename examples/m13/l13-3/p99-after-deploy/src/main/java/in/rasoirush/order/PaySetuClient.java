package in.rasoirush.order;

import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.stereotype.Component;

/**
 * Stands in for PaySetu's collect API. On a normal evening it answers in 30 ms plus a random
 * network delay with a 12 ms mean and a long tail: about 42 ms on average, about 85 ms at p99.
 */
@Component
class PaySetuClient {

    private final AtomicLong latencyMs = new AtomicLong(30);

    String collect(String orderNo, long amountPaise) {
        try {
            double tail = -12 * Math.log(1 - ThreadLocalRandom.current().nextDouble());
            Thread.sleep(latencyMs.get() + (long) tail);          // the network round trip to PaySetu
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
        return "PSU-" + orderNo.substring(orderNo.length() - 6);
    }

    void latency(long ms) {
        latencyMs.set(ms);
    }
}
