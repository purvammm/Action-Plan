package in.rasoirush.order;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

/** Release 41: each database step is its own short transaction; no connection is held during the PaySetu call. */
@Service
@Profile("release-41")
class CheckoutRelease41 implements Checkout {

    private final OrderStore store;
    private final PaySetuClient paySetu;

    CheckoutRelease41(OrderStore store, PaySetuClient paySetu) {
        this.store = store;
        this.paySetu = paySetu;
    }

    @Override
    public String checkout(String customer, long amountPaise) {
        String orderNo = store.insertPending(customer, amountPaise);
        String paymentRef = paySetu.collect(orderNo, amountPaise);
        store.markPaid(orderNo, paymentRef);
        return orderNo;
    }
}
