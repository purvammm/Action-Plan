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
        // STEP 4: the transition table as one switch over (state, event), with when guards
        OrderState next = switch (new Move(order.state(), event)) {
            // a guarded case must come before the unguarded case for the same patterns
            case Move(Placed _, PaymentCaptured(var upiRef)) when paidInTime(order, now) -> new Confirmed(upiRef);
            case Move(Placed _, PaymentCaptured(var upiRef)) ->
                    new Cancelled("payment arrived after " + PAYMENT_WINDOW.toMinutes() + " minutes; refund " + upiRef);
            case Move(Placed _, CancelRequested(var reason, _)) -> new Cancelled(reason);
            case Move(Confirmed _, PackingFinished(var store)) -> new Packed(store);
            case Move(Confirmed _, CancelRequested(var reason, _)) -> new Cancelled(reason);
            case Move(Packed _, RiderPickedUp(var rider)) -> new OutForDelivery(rider);
            case Move(Packed _, CancelRequested(var reason, var by)) when by == Party.STORE -> new Cancelled(reason);
            case Move(OutForDelivery _, HandedOver _) ->
                    new Delivered(Duration.between(order.placedAt(), now), !promise.isLate(order.placedAt()));
            // every other pair is illegal: a total pattern, written out on purpose
            case Move m -> throw new IllegalTransitionException(order, m.event());
        };
        return order.withState(next);
    }

    private static boolean paidInTime(Order order, Instant now) {
        return !now.isAfter(order.placedAt().plus(PAYMENT_WINDOW));
    }
}
