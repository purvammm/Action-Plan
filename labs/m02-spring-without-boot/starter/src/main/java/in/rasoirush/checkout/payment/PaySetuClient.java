package in.rasoirush.checkout.payment;

import java.math.BigDecimal;

/** The PaySetu UPI provider, as order-service sees it. Which implementation runs depends on the profile. */
public interface PaySetuClient {

    /** Sends a UPI collect request and returns the PaySetu reference once the customer has paid. */
    String collect(String orderId, BigDecimal amount);
}
