package in.rasoirush.rules;

/** Thrown when an event is not allowed in the order's current state. */
public final class IllegalTransitionException extends IllegalStateException {

    public IllegalTransitionException(Order order, OrderEvent event) {
        super(order.id() + ": " + event + " is not allowed in state " + order.state());
    }
}
