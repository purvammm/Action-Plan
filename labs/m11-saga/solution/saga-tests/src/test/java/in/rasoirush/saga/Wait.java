package in.rasoirush.saga;

import java.time.Duration;
import java.util.function.BooleanSupplier;

final class Wait {

    private Wait() {
    }

    /** Polls until the condition holds; returns false on timeout instead of throwing. */
    static boolean until(Duration timeout, BooleanSupplier condition) {
        long deadline = System.nanoTime() + timeout.toNanos();
        while (!condition.getAsBoolean()) {
            if (System.nanoTime() > deadline) {
                return false;
            }
            try {
                Thread.sleep(100);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
        return true;
    }
}
