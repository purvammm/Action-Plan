package in.rasoirush.payment;

import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Component;

@Component
public class PaymentStatusClient {

    private final PaySetu paySetu;

    PaymentStatusClient(PaySetu paySetu) {
        this.paySetu = paySetu;
    }

    // 1 call + up to 3 retries. Waits: 200 ms, then 400 ms, then 800 ms, each moved by a random jitter
    // (+/-50, +/-100, +/-200 ms: the multiplier scales it too), never below 200 ms or above 1 s
    @Retryable(includes = PaySetuUnavailableException.class, maxRetries = 3,
            delay = 200, multiplier = 2, jitter = 50, maxDelay = 1000)
    public String status(String orderId) {
        return paySetu.status(orderId);
    }

    // Same policy, but a decline is a final answer: excludes stops the retries at once
    @Retryable(excludes = PaymentDeclinedException.class, maxRetries = 3, delay = 200)
    public String charge(String orderId) {
        paySetu.calls.incrementAndGet();
        throw new PaymentDeclinedException("payer VPA blocked");
    }
}
