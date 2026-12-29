package in.rasoirush.payment;

/** A correct "no" from a healthy PaySetu: never retried, never counted by the circuit breaker. */
public class PaymentDeclinedException extends RuntimeException {

    public PaymentDeclinedException(String message) {
        super(message);
    }
}
