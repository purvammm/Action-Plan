package in.rasoirush.order;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import in.rasoirush.order.CatalogueClient.CatalogueProduct;
import in.rasoirush.order.PaySetuApi.CollectResponse;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.stereotype.Service;

/** POST /orders: price the basket at catalogue-service, store the order, ask PaySetu to collect. */
@Service
class CheckoutService {

    private final CatalogueClient catalogue;
    private final PaySetuClient paySetu;
    private final OrderRepository orders;
    private final MeterRegistry registry;

    CheckoutService(CatalogueClient catalogue, PaySetuClient paySetu, OrderRepository orders, MeterRegistry registry) {
        this.catalogue = catalogue;
        this.paySetu = paySetu;
        this.orders = orders;
        this.registry = registry;
    }

    OrderPlaced place(PlaceOrder order) {
        Timer.Sample sample = Timer.start(registry);
        String outcome = "error";
        try {
            List<String> skus = order.lines().stream().map(PlaceOrder.Line::sku).distinct().toList();
            Map<String, CatalogueProduct> prices = catalogue.products(skus).stream()
                    .collect(Collectors.toMap(CatalogueProduct::sku, Function.identity()));
            List<String> unknown = skus.stream().filter(sku -> !prices.containsKey(sku)).toList();
            if (!unknown.isEmpty()) {
                outcome = "rejected";
                throw new UnknownSkuException(unknown);
            }
            long totalPaise = order.lines().stream()
                    .mapToLong(line -> prices.get(line.sku()).pricePaise() * line.quantity())
                    .sum();
            String orderRef = orders.insert(order, prices, totalPaise);
            outcome = "payment_failed";
            CollectResponse collect = paySetu.collect(orderRef, totalPaise, order.upiId());
            orders.paymentRequested(orderRef, collect.collectRef());
            outcome = "placed";
            return new OrderPlaced(orderRef, totalPaise, "PAYMENT_REQUESTED", collect.collectRef());
        } finally {
            // Stopped in finally, with a bounded outcome tag, so failed checkouts are timed too (lesson 12.1).
            sample.stop(checkoutTimer(order.storeCode(), outcome));
        }
    }

    private Timer checkoutTimer(String store, String outcome) {
        return Timer.builder("rasoi.checkout")
                .description("POST /orders from basket to PaySetu collect request")
                .tag("store", store)
                .tag("outcome", outcome)
                .publishPercentileHistogram()
                .serviceLevelObjectives(Duration.ofMillis(100), Duration.ofMillis(300))
                .minimumExpectedValue(Duration.ofMillis(5))
                .maximumExpectedValue(Duration.ofSeconds(10))
                .register(registry);
    }
}
