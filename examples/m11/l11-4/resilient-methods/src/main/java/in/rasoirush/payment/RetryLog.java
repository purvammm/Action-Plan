package in.rasoirush.payment;

import java.util.ArrayList;
import java.util.List;
import org.springframework.context.event.EventListener;
import org.springframework.resilience.retry.MethodRetryEvent;
import org.springframework.stereotype.Component;

// Spring publishes a MethodRetryEvent for every exception that leaves a @Retryable method
@Component
class RetryLog {

    final List<Long> failedAt = new ArrayList<>();
    volatile boolean quiet;

    @EventListener
    void on(MethodRetryEvent event) {
        failedAt.add(System.nanoTime());
        if (quiet) {
            return;
        }
        System.out.println("  MethodRetryEvent: " + event.getMethod().getName() + " threw "
                + event.getFailure().getClass().getSimpleName() + ", retry aborted: " + event.isRetryAborted());
    }
}
