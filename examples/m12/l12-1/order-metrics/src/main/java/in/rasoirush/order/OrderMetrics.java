package in.rasoirush.order;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.DistributionSummary;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Component;

@Component
class OrderMetrics {

    static final List<String> STORES = List.of("PNQ-BANER", "PNQ-KOTHRUD", "BLR-HSR", "HYD-GACHI");

    private final MeterRegistry registry;
    private final Map<String, AtomicInteger> ridersFree = new ConcurrentHashMap<>();
    private final DistributionSummary basketValue;
    private final Timer paySetuCall;

    OrderMetrics(MeterRegistry registry) {
        this.registry = registry;
        for (String store : STORES) {                                  // gauge: sampled when scraped
            AtomicInteger riders = ridersFree.computeIfAbsent(store, s -> new AtomicInteger(s.startsWith("PNQ") ? 20 : 12));
            Gauge.builder("rasoi.riders.free", riders, AtomicInteger::get)
                 .tag("store", store).description("Riders free to pick up an order").register(registry);
        }
        this.basketValue = DistributionSummary.builder("rasoi.basket.value")
                .baseUnit("rupees")
                .serviceLevelObjectives(199, 499, 999)                // bucket edges in rupees
                .register(registry);
        this.paySetuCall = Timer.builder("rasoi.paysetu.call")
                .publishPercentiles(0.5, 0.95, 0.99)                   // computed in this JVM only
                .register(registry);
    }

    Timer checkoutTimer(String store) {                                 // one timer per store, cached by the registry
        return Timer.builder("rasoi.checkout")
                .tag("store", store)
                .publishPercentileHistogram()                           // buckets Prometheus can add up
                .serviceLevelObjectives(Duration.ofMillis(100), Duration.ofMillis(300))
                .minimumExpectedValue(Duration.ofMillis(5))
                .maximumExpectedValue(Duration.ofSeconds(2))
                .register(registry);
    }

    void orderPlaced(String store, String payment, long basketPaise, Duration paySetuTook) {
        Counter.builder("rasoi.orders.placed").tag("store", store).tag("payment", payment)
               .register(registry).increment();
        basketValue.record(basketPaise / 100.0);
        paySetuCall.record(paySetuTook);
        ridersFree.get(store).decrementAndGet();
    }

    void trackingPolled(String orderId) {                               // the mistake: one series per order
        Counter.builder("rasoi.tracking.polls").tag("orderId", orderId).register(registry).increment();
    }
}
