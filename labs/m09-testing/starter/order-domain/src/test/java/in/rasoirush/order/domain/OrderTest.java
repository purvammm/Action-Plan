package in.rasoirush.order.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

@DisplayName("Payment callbacks on an order placed at 19:10 IST")
class OrderTest {

    static final Instant PLACED = Instant.parse("2027-10-25T13:40:00Z");

    static Order inStatus(OrderStatus status) {
        return new Order("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", new BigDecimal("95.00"), status, PLACED,
                PLACED.plus(Duration.ofMinutes(20)));
    }

    @Nested
    @DisplayName("while the payment is pending")
    class Pending {

        Order order = inStatus(OrderStatus.PAYMENT_PENDING);

        @Test
        @DisplayName("a capture 2 minutes later confirms it")
        void captureInTime() {
            assertThat(order.paymentCaptured(PLACED.plus(Duration.ofMinutes(2))).status()).isEqualTo(OrderStatus.CONFIRMED);
        }

        // STEP 2: the edges of the 10-minute payment window (exactly 10 minutes, 1 second later) and a
        // failed payment; then two more @Nested classes: after it was cancelled (a late capture means a
        // refund, another failure changes nothing) and after it was confirmed (repeated callbacks change
        // nothing). Order.PAYMENT_WINDOW holds the 10 minutes.
    }
}
