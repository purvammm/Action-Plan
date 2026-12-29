package in.rasoirush.order;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import in.rasoirush.order.CatalogueClient.CatalogueProduct;
import in.rasoirush.order.OrderRepository.OrderView;
import in.rasoirush.order.PaySetuApi.CollectResponse;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;

/** POST /orders: price the basket at catalogue-service, store the order, ask PaySetu to collect. */
@Service
class CheckoutService {

    private static final Logger log = LoggerFactory.getLogger(CheckoutService.class);

    private final Pricing pricing;
    private final PaySetuClient paySetu;
    private final OrderRepository orders;
    private final MeterRegistry registry;

    CheckoutService(Pricing pricing, PaySetuClient paySetu, OrderRepository orders, MeterRegistry registry) {
        this.pricing = pricing;
        this.paySetu = paySetu;
        this.orders = orders;
        this.registry = registry;
    }

    /** The same Idempotency-Key always returns the same order: a retried request creates nothing new. */
    OrderPlaced place(PlaceOrder order, String idempotencyKey) {
        OrderView earlier = orders.findByIdempotencyKey(idempotencyKey).orElse(null);
        if (earlier != null) {
            return earlier.collectRef() != null ? placed(earlier) : requestPayment(earlier, order);
        }
        Timer.Sample sample = Timer.start(registry);
        String outcome = "error";
        try {
            List<String> skus = order.lines().stream().map(PlaceOrder.Line::sku).distinct().toList();
            Map<String, CatalogueProduct> prices = pricing.prices(skus).stream()
                    .collect(Collectors.toMap(CatalogueProduct::sku, Function.identity()));
            List<String> unknown = skus.stream().filter(sku -> !prices.containsKey(sku)).toList();
            if (!unknown.isEmpty()) {
                outcome = "rejected";
                throw new UnknownSkuException(unknown);
            }
            long totalPaise = order.lines().stream()
                    .mapToLong(line -> prices.get(line.sku()).pricePaise() * line.quantity())
                    .sum();
            OrderView stored;
            try {
                stored = orders.insert(order, prices, totalPaise, idempotencyKey);
            } catch (DuplicateKeyException sameKeyAtTheSameMoment) {
                outcome = "duplicate";
                return placed(orders.findByIdempotencyKey(idempotencyKey).orElseThrow());
            }
            outcome = "payment_failed";
            OrderPlaced placed = requestPayment(stored, order);
            outcome = "placed";
            return placed;
        } finally {
            sample.stop(Timer.builder("rasoi.checkout")
                    .description("POST /orders from basket to PaySetu collect request")
                    .tag("store", order.storeCode())
                    .tag("outcome", outcome)
                    .publishPercentileHistogram()
                    .serviceLevelObjectives(Duration.ofMillis(100), Duration.ofMillis(300))
                    .minimumExpectedValue(Duration.ofMillis(5))
                    .maximumExpectedValue(Duration.ofSeconds(10))
                    .register(registry));
        }
    }

    /** Also resumes an order whose first attempt stopped before PaySetu answered: same reference, same collect. */
    private OrderPlaced requestPayment(OrderView stored, PlaceOrder order) {
        CollectResponse collect = paySetu.collect(stored.orderRef(), stored.totalPaise(), order.upiId());
        orders.paymentRequested(stored.orderRef(), collect.collectRef());
        log.info("order {} at {}: {} paise, PaySetu collect {}", stored.orderRef(), stored.storeCode(),
                stored.totalPaise(), collect.collectRef());
        return new OrderPlaced(stored.orderRef(), stored.totalPaise(), "PAYMENT_REQUESTED", collect.collectRef());
    }

    private static OrderPlaced placed(OrderView order) {
        return new OrderPlaced(order.orderRef(), order.totalPaise(), order.status(), order.collectRef());
    }
}
