package in.rasoirush.order.saga;

public enum SagaState {
    STARTED, STOCK_RESERVED, PAYMENT_PENDING, COMPLETED,       // the happy path
    COMPENSATING, CANCELLED, REFUNDED                          // the way back
}
