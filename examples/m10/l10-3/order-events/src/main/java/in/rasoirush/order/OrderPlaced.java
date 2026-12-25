package in.rasoirush.order;

import java.math.BigDecimal;
import java.time.Instant;

// The event contract: a fact that already happened, named in the past tense.
public record OrderPlaced(String eventId, String orderId, String customer, String store,
        BigDecimal total, Instant placedAt) {}
