package in.rasoirush.order.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** The checkout model: plain records, so tests build real values instead of mocking them. */
public final class Checkout {

    private Checkout() {
    }

    public record CartLine(String sku, String name, int quantity, BigDecimal unitPrice) {
        public BigDecimal total() {
            return unitPrice.multiply(BigDecimal.valueOf(quantity));
        }
    }

    public record Cart(String customer, String storeCode, String upiVpa, List<CartLine> lines) {
        public Cart {
            lines = List.copyOf(lines);
        }

        public BigDecimal subtotal() {
            return lines.stream().map(CartLine::total).reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_EVEN);
        }
    }

    /** What PaySetu is asked to collect. The order number doubles as the idempotency key. */
    public record PaymentRequest(String orderNumber, BigDecimal amount, String upiVpa, String idempotencyKey) {
    }

    /** PaySetu's first answer to a UPI collect; the final result arrives later as a signed callback. */
    public enum CollectOutcome {
        /** Accepted: the customer's UPI app shows the request. */
        PENDING,
        /** Refused at once, for example an unknown VPA. */
        DECLINED,
        /** No answer (timeout, dropped connection): the collect may exist, so it is never resent. */
        UNKNOWN
    }

    public static final class OutOfStockException extends RuntimeException {
        public OutOfStockException(String orderNumber) {
            super("stock could not be reserved for " + orderNumber);
        }
    }

    public static final class PaymentDeclinedException extends RuntimeException {
        public PaymentDeclinedException(String orderNumber) {
            super("PaySetu declined the payment for " + orderNumber);
        }
    }

    public static final class UnknownOrderException extends RuntimeException {
        public UnknownOrderException(String orderNumber) {
            super("no order " + orderNumber);
        }
    }
}
