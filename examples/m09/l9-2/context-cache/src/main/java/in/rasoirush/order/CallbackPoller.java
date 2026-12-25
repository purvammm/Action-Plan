package in.rasoirush.order;

import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

// Stands in for anything that runs in the background: a scheduler, a Kafka listener, an outbox relay.
// It numbers the application contexts as they are created, so the test output can say which one ran.
@Component
public class CallbackPoller implements SmartLifecycle {

    private static final AtomicInteger CONTEXTS = new AtomicInteger();
    private final int context = CONTEXTS.incrementAndGet();
    private volatile boolean running;

    public int context() {
        return context;
    }

    @Override
    public void start() {
        running = true;
        System.out.println(">>   context #" + context + ": PaySetu callback poller started");
    }

    @Override
    public void stop() {
        running = false;
        System.out.println(">>   context #" + context + ": PaySetu callback poller stopped");
    }

    @Override
    public boolean isRunning() {
        return running;
    }
}
