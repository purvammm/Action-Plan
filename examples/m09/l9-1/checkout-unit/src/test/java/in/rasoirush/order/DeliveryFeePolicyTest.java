package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

@DisplayName("Delivery fee")
class DeliveryFeePolicyTest {

    static DeliveryFeePolicy at(String instant) {
        return new DeliveryFeePolicy(Clock.fixed(Instant.parse(instant), ZoneOffset.UTC));
    }

    @Nested
    @DisplayName("at 19:10 IST")
    class Evening {
        DeliveryFeePolicy policy = at("2027-10-25T13:40:00Z");

        @ParameterizedTest(name = "subtotal ₹{0} -> fee ₹{1}", quoteTextArguments = false)
        @CsvSource({ "30.00, 25.00", "198.99, 25.00", "199.00, 0.00", "450.00, 0.00" })
        void standardRules(BigDecimal subtotal, BigDecimal expected) {
            assertThat(policy.feeFor(subtotal)).isEqualByComparingTo(expected);
        }
    }

    @Nested
    @DisplayName("at 23:30 IST")
    class Night {
        DeliveryFeePolicy policy = at("2027-10-25T18:00:00Z");

        @ParameterizedTest(name = "subtotal ₹{0} -> fee ₹{1}", quoteTextArguments = false)
        @CsvSource({ "198.99, 40.00", "199.00, 15.00" })
        void nightSurcharge(BigDecimal subtotal, BigDecimal expected) {
            assertThat(policy.feeFor(subtotal)).isEqualByComparingTo(expected);
        }
    }
}
