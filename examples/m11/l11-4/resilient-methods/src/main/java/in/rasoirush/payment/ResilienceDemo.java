package in.rasoirush.payment;

import in.rasoirush.payment.RetryLayers.GatewayLayer;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
class ResilienceDemo implements ApplicationRunner {

    private final PaymentStatusClient client;
    private final GatewayLayer gateway;
    private final PaySetuBulkheads bulkheads;
    private final PaySetu paySetu;
    private final RetryLog log;

    ResilienceDemo(PaymentStatusClient client, GatewayLayer gateway, PaySetuBulkheads bulkheads, PaySetu paySetu,
            RetryLog log) {
        this.client = client;
        this.gateway = gateway;
        this.bulkheads = bulkheads;
        this.paySetu = paySetu;
        this.log = log;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        System.out.println("== 1. @Retryable: PaySetu fails twice, then answers");
        paySetu.failNext(2);
        System.out.println("  result: " + client.status("RR-PNQ-2027-000123") + " after " + paySetu.calls.get() + " calls");
        long wait1 = ms(log.failedAt.get(1) - log.failedAt.get(0));
        long wait2 = ms(System.nanoTime() - log.failedAt.get(1));
        // checked against the jitter windows, with 40 ms of slack for thread scheduling
        System.out.println("  first wait within 200..250 ms: " + (wait1 >= 200 && wait1 <= 250 + 40)
                + ", second wait within 300..500 ms: " + (wait2 >= 300 && wait2 <= 500 + 40));

        System.out.println("== 2. excludes: a declined payment is not retried");
        paySetu.calls.set(0);
        try {
            client.charge("RR-BLR-2027-000124");
        } catch (PaymentDeclinedException e) {
            System.out.println("  " + e.getClass().getSimpleName() + " after " + paySetu.calls.get() + " call");
        }

        System.out.println("== 3. Retry storm: PaySetu is down, three layers each retry twice");
        log.quiet = true;
        log.failedAt.clear();
        paySetu.calls.set(0);
        paySetu.failNext(1000);
        try {
            gateway.placeOrder("RR-HYD-2027-000125");
        } catch (PaySetuUnavailableException e) {
            System.out.println("  one customer request -> " + paySetu.calls.get() + " calls to PaySetu, "
                    + log.failedAt.size() + " MethodRetryEvents, caller got " + e.getClass().getSimpleName());
        }
        paySetu.calls.set(0);
        try {
            gateway.placeOrderRetryingOnce("RR-HYD-2027-000125");
        } catch (PaySetuUnavailableException e) {
            System.out.println("  retries in one layer only -> " + paySetu.calls.get() + " calls to PaySetu");
        }
        paySetu.failNext(0);

        System.out.println("== 4. @ConcurrencyLimit(4): 10 virtual threads charge at once, each call takes 200 ms");
        run10("BLOCK", id -> bulkheads.chargeBlocking(id));
        run10("REJECT", id -> bulkheads.chargeOrReject(id));
        run10("BLOCK, accessTimeout 100ms", id -> bulkheads.chargeWaitingBriefly(id));
    }

    interface Charge {
        String apply(String orderId) throws Exception;
    }

    private void run10(String policy, Charge charge) throws InterruptedException {
        paySetu.peak.set(0);
        long start = System.nanoTime();
        List<Future<String>> results = new ArrayList<>();
        try (var threads = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 10; i++) {
                String orderId = String.format("RR-PNQ-2027-%06d", 300 + i);
                Callable<String> task = () -> charge.apply(orderId);
                results.add(threads.submit(task));
            }
        }
        int ok = 0;
        int rejected = 0;
        String rejection = "";
        for (Future<String> f : results) {
            try {
                f.get();
                ok++;
            } catch (ExecutionException e) {
                rejected++;
                rejection = e.getCause().getClass().getName();
            }
        }
        long waves = ms(System.nanoTime() - start) / 200;        // whole 200 ms waves
        System.out.printf("  %-27s %2d charged, %d rejected, peak in flight %d, about %d x 200 ms%s%n", policy, ok, rejected,
                paySetu.peak.get(), waves, rejected > 0 ? "\n      " + rejection : "");
    }

    private static long ms(long nanos) {
        return nanos / 1_000_000;
    }
}
