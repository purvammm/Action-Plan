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

        // STEP 2: the edges of the 10-minute payment window, and a failed payment.
        @Test
        @DisplayName("a capture at exactly 10 minutes still confirms it")
        void captureAtTheEdgeOfTheWindow() {
            assertThat(order.paymentCaptured(PLACED.plus(Order.PAYMENT_WINDOW)).status()).isEqualTo(OrderStatus.CONFIRMED);
        }

        @Test
        @DisplayName("a capture 1 second after the window means a refund")
        void captureTooLate() {
            assertThat(order.paymentCaptured(PLACED.plus(Order.PAYMENT_WINDOW).plusSeconds(1)).status())
                    .isEqualTo(OrderStatus.REFUND_DUE);
        }

        @Test
        @DisplayName("a failed payment cancels it")
        void failure() {
            assertThat(order.paymentFailed().status()).isEqualTo(OrderStatus.CANCELLED);
        }

        @Test
        @DisplayName("the callback keeps everything but the status")
        void onlyTheStatusChanges() {
            Order confirmed = order.paymentCaptured(PLACED.plusSeconds(30));

            assertThat(confirmed).usingRecursiveComparison().ignoringFields("status").isEqualTo(order);
        }
    }

    @Nested
    @DisplayName("after it was cancelled")
    class Cancelled {

        Order order = inStatus(OrderStatus.CANCELLED);

        @Test
        @DisplayName("a late capture means a refund")
        void lateCapture() {
            assertThat(order.paymentCaptured(PLACED.plusSeconds(60)).status()).isEqualTo(OrderStatus.REFUND_DUE);
        }

        @Test
        @DisplayName("another failure changes nothing")
        void secondFailure() {
            assertThat(order.paymentFailed()).isEqualTo(order);
        }
    }

    @Nested
    @DisplayName("after it was confirmed")
    class Confirmed {

        Order order = inStatus(OrderStatus.CONFIRMED);

        @Test
        @DisplayName("a repeated capture callback changes nothing")
        void duplicateCapture() {
            assertThat(order.paymentCaptured(PLACED.plusSeconds(90))).isEqualTo(order);
        }

        @Test
        @DisplayName("a stray failure callback changes nothing")
        void strayFailure() {
            assertThat(order.paymentFailed()).isEqualTo(order);
        }
    }
}
