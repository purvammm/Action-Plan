package in.rasoirush.order.rules;

import static org.assertj.core.api.Assertions.assertThat;

import in.rasoirush.order.rules.DeliveryPromise.Compensation;
import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

// The same two classes, tested at every boundary with exact expected values.
class RulesTest {

    static final Instant PLACED = Instant.parse("2027-10-25T13:40:00Z");

    @ParameterizedTest(name = "₹{0} at {1} km -> ₹{2}", quoteTextArguments = false)
    @CsvSource({ "198.99, 4.0, 25.00", "199.00, 4.0, 0.00", "199.00, 4.1, 15.00", "60.00, 6.5, 40.00" })
    void fee(BigDecimal subtotal, double km, BigDecimal expected) {
        assertThat(new DeliveryFee().feeFor(subtotal, km)).isEqualByComparingTo(expected);
    }

    @ParameterizedTest(name = "delivered after {0} s -> refund ₹{1}, coupon ₹{2}")
    @CsvSource({ "1200, 0, 0", "1201, 25.00, 0", "2400, 25.00, 0", "2401, 25.00, 50.00" })
    void compensation(long seconds, BigDecimal refund, BigDecimal coupon) {
        Compensation c = new DeliveryPromise().compensationFor(PLACED, PLACED.plusSeconds(seconds), new BigDecimal("25.00"));
        assertThat(c.feeRefund()).isEqualByComparingTo(refund);
        assertThat(c.coupon()).isEqualByComparingTo(coupon);
    }
}
