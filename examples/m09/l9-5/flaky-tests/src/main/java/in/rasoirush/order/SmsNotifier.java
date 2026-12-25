package in.rasoirush.order;

import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;

// Sends "your order is on its way" asynchronously; the gateway call takes latencyMs.
public final class SmsNotifier {

    private final long latencyMs;
    private final List<String> sent = new CopyOnWriteArrayList<>();

    public SmsNotifier(long latencyMs) {
        this.latencyMs = latencyMs;
    }

    public void orderDispatched(String orderNumber) {
        CompletableFuture.runAsync(() -> sent.add(orderNumber),
                CompletableFuture.delayedExecutor(latencyMs, TimeUnit.MILLISECONDS));
    }

    public List<String> sent() {
        return sent;
    }
}
