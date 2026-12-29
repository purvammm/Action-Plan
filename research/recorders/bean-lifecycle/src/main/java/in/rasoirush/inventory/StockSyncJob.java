package in.rasoirush.inventory;

import org.springframework.context.SmartLifecycle;
import org.springframework.stereotype.Component;

// Starts after every singleton is ready, stops first on shutdown.
@Component
public class StockSyncJob implements SmartLifecycle {

    private volatile boolean running;

    @Override public void start() { running = true; Log.step("lifecycle-start", "start", "SmartLifecycle.start(), phase " + getPhase()); }
    @Override public void stop() { running = false; Log.step("lifecycle-stop", "stop", "SmartLifecycle.stop()"); }
    @Override public boolean isRunning() { return running; }
    @Override public int getPhase() { return 100; }
}
