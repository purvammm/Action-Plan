package in.rasoirush.payment;

/** PaySetu answered 5xx: it did not take the payment, so a retry is safe. */
public class PaySetuUnavailableException extends RuntimeException {

    public PaySetuUnavailableException(String message) {
        super(message);
    }
}
