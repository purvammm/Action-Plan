package in.rasoirush.order;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Release 42: the same steps, with one annotation added "so the insert and the update commit together". */
@Service
@Profile("release-42")
class CheckoutRelease42 implements Checkout {

    private final OrderStore store;
    private final PaySetuClient paySetu;

    CheckoutRelease42(OrderStore store, PaySetuClient paySetu) {
        this.store = store;
        this.paySetu = paySetu;
    }

    @Override
    @Transactional
    public String checkout(String customer, long amountPaise) {
        String orderNo = store.insertPending(customer, amountPaise);
        String paymentRef = paySetu.collect(orderNo, amountPaise);
        store.markPaid(orderNo, paymentRef);
        return orderNo;
    }
}
