package in.rasoirush.order.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Delivery fee")
class DeliveryFeePolicyTest {

    /** A policy whose clock stands still at this time of 25 October 2027 in Pune. */
    static DeliveryFeePolicy at(String istTime) {
        LocalDateTime local = LocalDateTime.parse("2027-10-25T" + istTime);
        return new DeliveryFeePolicy(Clock.fixed(local.atZone(ZoneId.of("Asia/Kolkata")).toInstant(), ZoneOffset.UTC));
    }

    // STEP 2: a row on each side of every boundary: ₹199.00, 19:00 and 22:00.
    @ParameterizedTest(name = "subtotal ₹{0} at {1} IST -> fee ₹{2}", quoteTextArguments = false)
    @CsvSource({
            "60.00, 14:00, 25.00",
            "198.99, 18:59, 25.00",
            "198.99, 19:00, 35.00",
            "120.00, 21:59, 35.00",
            "120.00, 22:00, 25.00",
            "199.00, 19:30, 0.00",
            "450.00, 14:00, 0.00" })
    void feeFor(BigDecimal subtotal, String istTime, BigDecimal expected) {
        assertThat(at(istTime).feeFor(subtotal)).isEqualByComparingTo(expected);
    }
}
