package in.rasoirush.rules;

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
import in.rasoirush.rules.OrderState.Placed;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;

/** The order state machine: which event is allowed in which state, and what it leads to. */
public final class OrderLifecycle {

    /** A UPI confirmation that arrives later than this is refunded instead of accepted. */
    public static final Duration PAYMENT_WINDOW = Duration.ofMinutes(10);

    private final Clock clock;
    private final DeliveryPromise promise;

    public OrderLifecycle(Clock clock) {
        this.clock = Objects.requireNonNull(clock, "clock");
        this.promise = new DeliveryPromise(clock);
    }

    /** One move of the state machine: the state the order is in and the event that arrived. */
    private record Move(OrderState from, OrderEvent event) {}

    /** Returns the order in its next state, or throws IllegalTransitionException. */
    public Order apply(Order order, OrderEvent event) {
        Instant now = clock.instant();
        // STEP 4: the transition table as one switch over new Move(order.state(), event), with when guards.
        //   Placed + PaymentCaptured, paid within PAYMENT_WINDOW -> Confirmed(upiRef)       (guard: paidInTime)
        //   Placed + PaymentCaptured, paid later                -> Cancelled("payment arrived after 10 minutes; refund " + upiRef)
        //   Placed or Confirmed + CancelRequested, anyone asks  -> Cancelled(reason)
        //   Confirmed + PackingFinished                         -> Packed(store)
        //   Packed + RiderPickedUp                              -> OutForDelivery(rider)
        //   Packed + CancelRequested, only when the STORE asks  -> Cancelled(reason)          (guard: by == Party.STORE)
        //   OutForDelivery + HandedOver                         -> Delivered(time since placedAt, !promise.isLate(placedAt))
        //   every other pair                                    -> throw new IllegalTransitionException(order, event)
        // Then: return order.withState(next);
        throw new UnsupportedOperationException("STEP 4: the transition switch is not written yet");
    }

    private static boolean paidInTime(Order order, Instant now) {
        return !now.isAfter(order.placedAt().plus(PAYMENT_WINDOW));
    }
}
