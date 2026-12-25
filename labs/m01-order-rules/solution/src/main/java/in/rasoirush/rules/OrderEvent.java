package in.rasoirush.rules;

/** What can happen to an order: each event may move it to a new state. */
public sealed interface OrderEvent {

    /** PaySetu reports that the UPI collect request was paid. */
    record PaymentCaptured(String upiRef) implements OrderEvent {}

    /** The dark store has packed every line. */
    record PackingFinished(String store) implements OrderEvent {}

    /** A rider has collected the bag from the store. */
    record RiderPickedUp(String rider) implements OrderEvent {}

    /** The rider has handed the bag to the customer. */
    record HandedOver() implements OrderEvent {}

    /** Someone asks to cancel; who asks matters once the order is packed. */
    record CancelRequested(String reason, Party by) implements OrderEvent {}

    enum Party { CUSTOMER, STORE }
}
