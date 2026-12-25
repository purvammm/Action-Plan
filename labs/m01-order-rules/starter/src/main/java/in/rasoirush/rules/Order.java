package in.rasoirush.rules;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.regex.Pattern;

/**
 * An order as an immutable value. A state change returns a new Order ({@link #withState});
 * nothing is ever edited in place.
 */
public record Order(String id, String customer, String store, List<OrderLine> lines, Instant placedAt, OrderState state) {

    private static final Pattern ID = Pattern.compile("RR-(PNQ|BLR|HYD)-\\d{4}-\\d{6}");

    public Order {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(customer, "customer");
        Objects.requireNonNull(store, "store");
        Objects.requireNonNull(placedAt, "placedAt");
        Objects.requireNonNull(state, "state");
        if (!ID.matcher(id).matches()) {
            throw new IllegalArgumentException("not a Rasoi Rush order ID: " + id);
        }
        if (lines.isEmpty()) {
            throw new IllegalArgumentException("an order needs at least one line");
        }
        lines = List.copyOf(lines);   // records are only shallowly immutable: copy the caller's list
    }

    /** A new order starts in Placed, at the instant the injected clock reports. */
    public static Order place(String id, String customer, String store, List<OrderLine> lines, Clock clock) {
        return new Order(id, customer, store, lines, clock.instant(), new OrderState.Placed());
    }

    public Money subtotal() {
        return lines.stream().map(OrderLine::total).reduce(Money.ZERO, Money::plus);
    }

    public Order withState(OrderState next) {
        return new Order(id, customer, store, lines, placedAt, next);
    }
}
