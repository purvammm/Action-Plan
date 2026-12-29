package in.rasoirush.order;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.UUID;

import in.rasoirush.order.InventoryClient.ReservationRequest;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;

@Service
public class OrderService {

    public record PlacedOrder(String orderId, String status, BigDecimal total, String eventId, int partition) {}

    private final InventoryClient inventory;
    private final OrderEventPublisher events;
    private final Prices prices;
    private final Clock clock;

    OrderService(InventoryClient inventory, OrderEventPublisher events, Prices prices) {
        this.inventory = inventory;
        this.events = events;
        this.prices = prices;
        this.clock = Clock.systemUTC();
    }

    public PlacedOrder place(PlaceOrderRequest order) {
        BigDecimal unitPrice = prices.unitPrice(order.sku()).orElseThrow(() -> new UnknownSkuException(order.sku()));
        // One key per logical reservation: a retry of the same order sends the same key.
        String idempotencyKey = UUID.nameUUIDFromBytes(("reserve:" + order.orderId()).getBytes(StandardCharsets.UTF_8)).toString();
        try {
            inventory.reserve(new ReservationRequest(order.orderId(), order.store(), order.sku(), order.quantity()), idempotencyKey);
        } catch (ResourceAccessException e) {
            // Timeouts, refused and reset connections happen below HTTP: no status handler sees them.
            throw new InventoryUnavailableException("inventory-service did not answer: " + e.getMessage(), e);
        }
        BigDecimal total = unitPrice.multiply(BigDecimal.valueOf(order.quantity())).setScale(2, RoundingMode.HALF_EVEN);
        OrderPlaced event = new OrderPlaced(UUID.randomUUID().toString(), order.orderId(), order.customer(), order.phone(),
                order.store(), order.sku(), order.quantity(), total, clock.instant());
        var sent = events.publish(event);
        int partition = sent == null || sent.getRecordMetadata() == null ? -1 : sent.getRecordMetadata().partition();
        return new PlacedOrder(order.orderId(), "PLACED", total, event.eventId(), partition);
    }
}
