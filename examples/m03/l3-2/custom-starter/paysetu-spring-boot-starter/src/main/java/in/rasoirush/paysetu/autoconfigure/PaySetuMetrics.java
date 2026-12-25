package in.rasoirush.paysetu.autoconfigure;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;

/** Counts collect requests, so dashboards can compare them with PaySetu's callbacks. */
public class PaySetuMetrics {

    private final Counter collects;

    PaySetuMetrics(MeterRegistry registry) {
        this.collects = Counter.builder("paysetu.collect.requests").register(registry);
    }

    public void collectSent() {
        this.collects.increment();
    }
}
