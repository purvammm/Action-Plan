package in.rasoirush.notification;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Run 1 stops both listeners right after their database commit for one order,
// so the JVM can be killed before Kafka hears about the processed offset.
@Component
class CrashSwitch {

    private final String crashAfter;
    private final CountDownLatch bothCommitted = new CountDownLatch(2);

    CrashSwitch(@Value("${demo.crash-after:}") String crashAfter) {
        this.crashAfter = crashAfter;
    }

    void maybeCrash(OrderPlaced event) {
        if (event.orderId().equals(crashAfter)) {
            bothCommitted.countDown();
            try {
                Thread.sleep(Long.MAX_VALUE);          // never return: no offset commit
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }

    boolean awaitBothCommitted() throws InterruptedException {
        return bothCommitted.await(60, TimeUnit.SECONDS);
    }

    boolean enabled() {
        return !crashAfter.isEmpty();
    }
}
