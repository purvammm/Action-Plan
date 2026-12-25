package in.rasoirush.shop.order;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.modulith.events.Externalized;

// Version 2 of the event: deliverySlot is new. Topic order-events, Kafka key = order ID.
@Externalized("order-events::#{orderId()}")
public record OrderPlaced(int version, String orderId, String store, String customer,
        List<Line> lines, BigDecimal total, String deliverySlot) {

    public record Line(String sku, int quantity, BigDecimal price) {
    }
}
