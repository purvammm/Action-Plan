package in.rasoirush.order.rules;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;

// Runs every line of both classes, so line coverage is 100%. The assertions prove much less.
class WeakRulesTest {

    static final Instant PLACED = Instant.parse("2027-10-25T13:40:00Z");

    @Test
    void feeIsCalculated() {
        DeliveryFee fees = new DeliveryFee();
        assertThat(fees.feeFor(new BigDecimal("60.00"), 2.0)).isNotNull();
        assertThat(fees.feeFor(new BigDecimal("450.00"), 6.5)).isPositive();
    }

    @Test
    void lateOrdersAreCompensated() {
        DeliveryPromise promise = new DeliveryPromise();
        assertThat(promise.compensationFor(PLACED, PLACED.plusSeconds(600), new BigDecimal("25.00"))).isNotNull();
        assertThat(promise.compensationFor(PLACED, PLACED.plusSeconds(3_000), new BigDecimal("25.00")).coupon())
                .isPositive();
    }
}
