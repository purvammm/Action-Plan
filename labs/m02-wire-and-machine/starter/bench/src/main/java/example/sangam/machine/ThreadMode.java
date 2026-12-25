package example.sangam.machine;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The three ways the lab runs 10,000 blocking tasks, such as calls that wait for BharatSwitch to answer. */
public enum ThreadMode {
    POOL_OF_200("pool of 200 platform threads"),
    PLATFORM_PER_TASK("one new platform thread per task"),
    VIRTUAL_PER_TASK("one virtual thread per task");

    /** Tomcat's default maxThreads, and a common size for a service's request pool. */
    public static final int POOL_SIZE = 200;

    private final String label;

    ThreadMode(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }

    /** A new executor for this mode. The caller closes it, and close() waits until every task has finished. */
    public ExecutorService newExecutor() {
        return switch (this) {
            case POOL_OF_200 -> Executors.newFixedThreadPool(POOL_SIZE);
            // Lab step 5: an executor that starts a new platform (OS) thread for every task it is given.
            // Executors has a factory method that takes a ThreadFactory; Thread.ofPlatform() builds one.
            case PLATFORM_PER_TASK -> throw new UnsupportedOperationException(
                    "lab step 5: return an executor that starts one new platform thread per task");
            // Lab step 5: an executor that starts a new virtual thread for every task it is given.
            case VIRTUAL_PER_TASK -> throw new UnsupportedOperationException(
                    "lab step 5: return an executor that starts one virtual thread per task");
        };
    }
}
