package in.rasoirush.payment;

// The loyalty team ships an implementation next quarter; until then no bean exists.
public interface LoyaltyClient {
    String award(String orderId);
}
