package in.rasoirush.rules;

import static in.rasoirush.rules.TestData.PLACED_AT;
import static in.rasoirush.rules.TestData.ananyasOrder;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import in.rasoirush.rules.OrderEvent.CancelRequested;
import in.rasoirush.rules.OrderEvent.HandedOver;
import in.rasoirush.rules.OrderEvent.PackingFinished;
import in.rasoirush.rules.OrderEvent.Party;
import in.rasoirush.rules.OrderEvent.PaymentCaptured;
import in.rasoirush.rules.OrderEvent.RiderPickedUp;
import in.rasoirush.rules.OrderState.Cancelled;
import in.rasoirush.rules.OrderState.Confirmed;
import in.rasoirush.rules.OrderState.Delivered;
import in.rasoirush.rules.OrderState.OutForDelivery;
import in.rasoirush.rules.OrderState.Packed;

import java.time.Duration;

import org.junit.jupiter.api.Test;

class OrderLifecycleTest {

    private final ManualClock clock = new ManualClock(PLACED_AT);
    private final OrderLifecycle lifecycle = new OrderLifecycle(clock);

    /** Moves the clock, then applies the event. */
    private Order after(int minutes, Order order, OrderEvent event) {
        clock.advance(Duration.ofMinutes(minutes));
        return lifecycle.apply(order, event);
    }

    @Test
    void theHappyPathEndsDeliveredOnTime() {
        Order order = after(3, ananyasOrder(clock), new PaymentCaptured("PAYSETU-UPI-7Q2M"));
        assertThat(order.state()).isEqualTo(new Confirmed("PAYSETU-UPI-7Q2M"));
        order = after(6, order, new PackingFinished("PNQ-BANER"));
        assertThat(order.state()).isEqualTo(new Packed("PNQ-BANER"));
        order = after(2, order, new RiderPickedUp("Imran"));
        assertThat(order.state()).isEqualTo(new OutForDelivery("Imran"));
        order = after(7, order, new HandedOver());

        assertThat(order.state()).isEqualTo(new Delivered(Duration.ofMinutes(18), true));
        assertThat(order.state().isFinal()).isTrue();
    }

    @Test
    void aLateDeliveryIsRecordedAsLate() {
        Order order = ananyasOrder(clock).withState(new OutForDelivery("Imran"));
        order = after(26, order, new HandedOver());
        assertThat(order.state()).isEqualTo(new Delivered(Duration.ofMinutes(26), false));
    }

    @Test
    void theCustomerCanCancelBeforePacking() {
        Order placed = ananyasOrder(clock);
        assertThat(lifecycle.apply(placed, new CancelRequested("ordered twice", Party.CUSTOMER)).state())
                .isEqualTo(new Cancelled("ordered twice"));
        Order confirmed = placed.withState(new Confirmed("PAYSETU-UPI-7Q2M"));
        assertThat(lifecycle.apply(confirmed, new CancelRequested("ordered twice", Party.CUSTOMER)).state())
                .isEqualTo(new Cancelled("ordered twice"));
    }

    @Test
    void finalStatesAcceptNoMoreEvents() {
        Order delivered = ananyasOrder(clock).withState(new Delivered(Duration.ofMinutes(18), true));
        assertThatThrownBy(() -> lifecycle.apply(delivered, new CancelRequested("too late", Party.CUSTOMER)))
                .isInstanceOf(IllegalTransitionException.class)
                .hasMessageContaining("RR-PNQ-2027-000123");
        // a UPI callback for an order that was already cancelled must not revive it
        Order cancelled = ananyasOrder(clock).withState(new Cancelled("ordered twice"));
        assertThatThrownBy(() -> lifecycle.apply(cancelled, new PaymentCaptured("PAYSETU-UPI-7Q2M")))
                .isInstanceOf(IllegalTransitionException.class);
    }

    // STEP 7: tests for the two guards in OrderLifecycle (the solution adds three)

    @Test
    void aPaymentAfterTheWindowCancelsTheOrderAndRefunds() {
        Order order = after(11, ananyasOrder(clock), new PaymentCaptured("PAYSETU-UPI-9K4D"));
        assertThat(order.state()).isInstanceOf(Cancelled.class);
        assertThat(((Cancelled) order.state()).reason()).contains("refund PAYSETU-UPI-9K4D");
    }

    @Test
    void onlyTheStoreCanCancelAPackedOrder() {
        Order packed = ananyasOrder(clock).withState(new Packed("PNQ-BANER"));
        assertThatThrownBy(() -> lifecycle.apply(packed, new CancelRequested("changed my mind", Party.CUSTOMER)))
                .isInstanceOf(IllegalTransitionException.class);
        assertThat(lifecycle.apply(packed, new CancelRequested("milk crate damaged", Party.STORE)).state())
                .isEqualTo(new Cancelled("milk crate damaged"));
    }

    @Test
    void aRiderCannotCollectAnOrderThatIsNotPacked() {
        Order confirmed = ananyasOrder(clock).withState(new Confirmed("PAYSETU-UPI-7Q2M"));
        assertThatThrownBy(() -> lifecycle.apply(confirmed, new RiderPickedUp("Imran")))
                .isInstanceOf(IllegalTransitionException.class);
    }
}
