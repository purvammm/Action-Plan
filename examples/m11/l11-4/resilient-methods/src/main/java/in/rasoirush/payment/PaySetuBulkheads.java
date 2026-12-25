package in.rasoirush.payment;

import org.springframework.resilience.annotation.ConcurrencyLimit;
import org.springframework.resilience.annotation.ConcurrencyLimit.ThrottlePolicy;
import org.springframework.stereotype.Component;

// At most 4 concurrent calls to PaySetu, whatever the number of (virtual) threads
@Component
public class PaySetuBulkheads {

    private final PaySetu paySetu;

    PaySetuBulkheads(PaySetu paySetu) {
        this.paySetu = paySetu;
    }

    @ConcurrencyLimit(4)                                             // policy BLOCK: callers wait
    public String chargeBlocking(String orderId) throws InterruptedException {
        return paySetu.slowCharge(orderId);
    }

    @ConcurrencyLimit(limit = 4, policy = ThrottlePolicy.REJECT)    // callers over the limit fail at once
    public String chargeOrReject(String orderId) throws InterruptedException {
        return paySetu.slowCharge(orderId);
    }

    @ConcurrencyLimit(limit = 4, accessTimeout = "100ms")           // wait at most 100 ms (7.1.1)
    public String chargeWaitingBriefly(String orderId) throws InterruptedException {
        return paySetu.slowCharge(orderId);
    }
}
