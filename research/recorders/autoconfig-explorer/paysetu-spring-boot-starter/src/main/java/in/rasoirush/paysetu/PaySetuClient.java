package in.rasoirush.paysetu;

/** What payment-service needs from PaySetu, the UPI provider sandbox. */
public interface PaySetuClient {

    /** Starts a UPI collect request for an order and returns PaySetu's reference. */
    String collect(String orderId, long amountPaise, String vpa);

    String describe();
}
