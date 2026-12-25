package in.rasoirush.catalogue;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.concurrent.CountDownLatch;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

/**
 * The Diwali sale ends at midnight and two price-sync workers push prices for RR-SKU-0042 to the Baner store.
 * worker-a holds the old sale price (25.00) and stalls; worker-b holds the new price (30.00).
 */
@SpringBootApplication
public class PriceSyncApp {

    static final String SKU = "RR-SKU-0042";
    static final Duration LEASE = Duration.ofMillis(1000);

    public static void main(String[] args) {
        SpringApplication.run(PriceSyncApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(PriceSyncLock lock, StorePrices prices) {
        return args -> {
            run(false, lock, prices);
            run(true, lock, prices);
        };
    }

    static void run(boolean fenced, PriceSyncLock lock, StorePrices prices) throws Exception {
        System.out.println(fenced ? "== with fencing tokens" : "== lock only, no fencing");
        lock.reset(SKU);
        prices.reset(SKU);
        CountDownLatch aHasLock = new CountDownLatch(1);
        CountDownLatch bDone = new CountDownLatch(1);

        Thread a = Thread.ofVirtual().start(() -> {
            try {
                PriceSyncLock.Lease lease = lock.acquire(SKU, "worker-a", LEASE);
                System.out.println("worker-a: lock acquired, lease " + LEASE.toMillis() + " ms, fencing token "
                        + lease.fencingToken() + "; stalls before writing 25.00 (a long GC pause)");
                aHasLock.countDown();
                bDone.await();
                int rows = fenced ? prices.write(SKU, new BigDecimal("25.00"), lease.fencingToken())
                        : prices.write(SKU, new BigDecimal("25.00"));
                System.out.println("worker-a: resumes and writes 25.00" + (fenced ? " with token " + lease.fencingToken() : "")
                        + ": " + rows + " row" + (rows == 0 ? "s, rejected" : ""));
                System.out.println("worker-a: release -> " + (lock.release(lease) ? "deleted its lock" : "not its lock any more"));
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });

        aHasLock.await();
        long start = System.nanoTime();
        PriceSyncLock.Lease lease = lock.acquire(SKU, "worker-b", LEASE);
        long waited = Math.round((System.nanoTime() - start) / 1e8) * 100;
        int rows = fenced ? prices.write(SKU, new BigDecimal("30.00"), lease.fencingToken())
                : prices.write(SKU, new BigDecimal("30.00"));
        System.out.println("worker-b: lock acquired after about " + waited + " ms (worker-a's lease ran out), fencing token "
                + lease.fencingToken() + ", writes 30.00: " + rows + " row");
        System.out.println("worker-b: release -> " + (lock.release(lease) ? "deleted its lock" : "not its lock any more"));
        bDone.countDown();
        a.join();
        System.out.println("store_price PNQ-BANER " + SKU + ": " + prices.show(SKU));
    }
}
