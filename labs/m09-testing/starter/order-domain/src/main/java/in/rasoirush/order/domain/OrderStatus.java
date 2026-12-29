package in.rasoirush.order.domain;

public enum OrderStatus {
    /** Stock reserved, UPI collect sent; waiting for PaySetu's callback. */
    PAYMENT_PENDING,
    /** Paid in time: the store packs it. */
    CONFIRMED,
    /** The payment failed; the stock was released. */
    CANCELLED,
    /** Money arrived too late, or for a cancelled order: it must go back to the customer. */
    REFUND_DUE
}
