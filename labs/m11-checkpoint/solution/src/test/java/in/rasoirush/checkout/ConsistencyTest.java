package in.rasoirush.checkout;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;

/** The model solution's tests: written first, each failed against the provided flow for its fault. */
class ConsistencyTest extends CheckoutTestBase {

    @Test
    void anOrderThatRolledBackAfterItsEventLeavesNoReservation() throws Exception {
        PlaceOrder order = order("ananya@upi");
        faults.crashAfterEventOf(order.orderId());

        assertThat(place(order)).isEqualTo("FAILED");
        Thread.sleep(2000);                                            // time for a ghost event to arrive, if there is one
        assertThat(orderExists(order.orderId())).isFalse();
        assertThat(reservations(order.orderId())).as("reservations for an order that does not exist").isZero();
    }

    @Test
    void aDuplicateDeliveryReservesOnce() throws Exception {
        PlaceOrder order = order("ananya@upi");
        assertThat(place(order)).isEqualTo("CONFIRMED");
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0);

        assertThat(deliverAgain(order.orderId())).isPositive();
        Thread.sleep(2000);
        assertThat(reservations(order.orderId())).as("reservations after a duplicate delivery").isEqualTo(1);
    }

    @Test
    void aPaymentTimeoutChargesOnce() {
        PlaceOrder order = order("slow.payer@upi");

        assertThat(place(order)).isEqualTo("CONFIRMED");
        assertThat(paySetuDebits(order.orderId())).as("PaySetu debits after a timeout and a retry").isEqualTo(1);
    }

    @Test
    void aDeclinedOrderReleasesItsStock() {
        PlaceOrder order = order("blocked.payer@upi");

        assertThat(place(order)).isEqualTo("CANCELLED");
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0 && heldUnits(order.orderId()) == 0);
        assertThat(reservations(order.orderId())).isEqualTo(1);
        assertThat(heldUnits(order.orderId())).as("units still held for a cancelled order").isZero();
    }

    @Test
    void aRelayCrashAfterTheAcknowledgementReservesOnce() throws Exception {
        faults.crashRelay(1);
        PlaceOrder order = order("ananya@upi");

        assertThat(place(order)).isEqualTo("CONFIRMED");
        waitFor(Duration.ofSeconds(10), () -> reservations(order.orderId()) > 0);
        Thread.sleep(1500);
        assertThat(reservations(order.orderId())).as("reservations after the relay published twice").isEqualTo(1);
    }
}
