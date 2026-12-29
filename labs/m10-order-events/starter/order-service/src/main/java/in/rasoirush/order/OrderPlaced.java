package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;

// The event contract on order-events: a fact, named in the past tense. eventId is minted once, here;
// consumers deduplicate on it, never on the Kafka offset.
public record OrderPlaced(String eventId, String orderId, String customer, String phone, String store,
        String sku, int quantity, BigDecimal total, Instant placedAt) {}
