package in.rasoirush.order.rules;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;

// The 20-minute promise: a late order earns a refund of its delivery fee, and a very late one a ₹50 coupon.
public final class DeliveryPromise {

    static final Duration PROMISE = Duration.ofMinutes(20);
    static final Duration VERY_LATE = Duration.ofMinutes(40);
    static final BigDecimal COUPON = new BigDecimal("50.00");

    public record Compensation(BigDecimal feeRefund, BigDecimal coupon) {
    }

    public Compensation compensationFor(Instant placedAt, Instant deliveredAt, BigDecimal deliveryFee) {
        Duration took = Duration.between(placedAt, deliveredAt);
        if (took.compareTo(PROMISE) <= 0) {
            return new Compensation(BigDecimal.ZERO, BigDecimal.ZERO);
        }
        BigDecimal coupon = took.compareTo(VERY_LATE) > 0 ? COUPON : BigDecimal.ZERO;
        return new Compensation(deliveryFee, coupon);
    }
}
