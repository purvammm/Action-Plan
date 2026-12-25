package in.rasoirush.payment;

import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

// Stand-in for PaySetu: fails the next N calls, and counts every call it receives
@Component
public class PaySetu {

    public final AtomicInteger calls = new AtomicInteger();
    private final AtomicInteger failNext = new AtomicInteger();
    final AtomicInteger inFlight = new AtomicInteger();
    final AtomicInteger peak = new AtomicInteger();

    void failNext(int n) {
        failNext.set(n);
    }

    String status(String orderId) {
        calls.incrementAndGet();
        if (failNext.getAndDecrement() > 0) {
            throw new PaySetuUnavailableException("PaySetu answered 503");
        }
        return "CAPTURED";
    }

    String slowCharge(String orderId) throws InterruptedException {
        int now = inFlight.incrementAndGet();
        peak.accumulateAndGet(now, Math::max);
        try {
            Thread.sleep(200);
            return "CAPTURED";
        } finally {
            inFlight.decrementAndGet();
        }
    }
}
