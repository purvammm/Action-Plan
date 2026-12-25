package in.rasoirush.rules;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/**
 * Asks several dark stores for stock at the same time and returns the best answer that
 * arrives within the timeout. Simplified: a real router would ask only the stores that can
 * reach the customer's pin code in time.
 */
public final class StockFanOut {

    private final List<StockClient> stores;
    private final Duration timeout;

    public StockFanOut(List<StockClient> stores, Duration timeout) {
        this.stores = List.copyOf(stores);
        this.timeout = Objects.requireNonNull(timeout, "timeout");
    }

    /**
     * The in-time answer with the most units that covers the quantity; ties go to the store
     * listed first. A store that is offline, or slower than the timeout, gives no answer.
     */
    public Optional<StockAnswer> best(Sku sku, int quantity) throws InterruptedException {
        // STEP 6: one virtual thread per store, all at once, and stop waiting at the timeout
        List<Callable<StockAnswer>> calls = new ArrayList<>();
        for (StockClient store : stores) {
            calls.add(() -> store.stockOf(sku));
        }
        List<StockAnswer> answers = new ArrayList<>();
        try (ExecutorService perCall = Executors.newVirtualThreadPerTaskExecutor()) {
            // invokeAll returns when every call has finished or the timeout has passed,
            // and cancels (interrupts) the calls that are still running
            for (Future<StockAnswer> call : perCall.invokeAll(calls, timeout.toNanos(), TimeUnit.NANOSECONDS)) {
                if (call.state() == Future.State.SUCCESS) {
                    answers.add(call.resultNow());
                }
            }
        }   // close() waits for the cancelled calls to end; Thread.sleep ends at once on interrupt
        return answers.stream()
                .filter(answer -> answer.units() >= quantity)
                .max(Comparator.comparingInt(StockAnswer::units));
    }
}
