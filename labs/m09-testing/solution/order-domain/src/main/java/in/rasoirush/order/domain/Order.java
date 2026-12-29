package in.rasoirush.order.domain;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;

/**
 * An order and what payment callbacks do to it. A capture counts only within the payment window:
 * later than that, the 20-minute promise cannot be kept, so the money is refunded instead.
 */
public record Order(String orderNumber, String customer, String storeCode, BigDecimal total, OrderStatus status,
                    Instant placedAt, Instant promisedBy) {

    public static final Duration PAYMENT_WINDOW = Duration.ofMinutes(10);

    /** PaySetu captured the money at capturedAt (from its signed callback). */
    public Order paymentCaptured(Instant capturedAt) {
        return switch (status) {
            case PAYMENT_PENDING -> withStatus(
                    capturedAt.isAfter(placedAt.plus(PAYMENT_WINDOW)) ? OrderStatus.REFUND_DUE : OrderStatus.CONFIRMED);
            case CANCELLED -> withStatus(OrderStatus.REFUND_DUE);
            case CONFIRMED, REFUND_DUE -> this;   // a repeated callback changes nothing
        };
    }

    /** PaySetu reports that the customer declined or the collect expired. */
    public Order paymentFailed() {
        return status == OrderStatus.PAYMENT_PENDING ? withStatus(OrderStatus.CANCELLED) : this;
    }

    private Order withStatus(OrderStatus next) {
        return new Order(orderNumber, customer, storeCode, total, next, placedAt, promisedBy);
    }
}
