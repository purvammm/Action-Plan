package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;

/** An example to copy: one order, paid at once. Your tests go next to it, one per fault. */
class HappyPathTest extends CheckoutTestBase {

    @Test
    void aPaidOrderIsConfirmedReservesItsStockOnceAndIsChargedOnce() {
        PlaceOrder order = order("ananya@upi");

        assertThat(place(order)).isEqualTo("CONFIRMED");
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0);
        assertThat(reservations(order.orderId())).isEqualTo(1);
        assertThat(heldUnits(order.orderId())).isEqualTo(2);
        assertThat(paySetuDebits(order.orderId())).isEqualTo(1);
    }
}
