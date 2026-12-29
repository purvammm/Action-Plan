package in.rasoirush.order;

public enum SagaState {
    STARTED, STOCK_RESERVED, PAYMENT_PENDING, COMPLETED,       // the happy path
    COMPENSATING, CANCELLED, REFUNDING, REFUNDED;              // the way back

    static final java.util.Set<SagaState> FINAL = java.util.EnumSet.of(COMPLETED, CANCELLED, REFUNDED);
}
