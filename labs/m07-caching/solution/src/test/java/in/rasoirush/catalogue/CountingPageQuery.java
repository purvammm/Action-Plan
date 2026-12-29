package in.rasoirush.catalogue;

import java.time.Duration;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * The real ProductPageQuery, counting every load. The stampede test can also hold each load for a
 * while, so that a hundred readers are certain to arrive while the first load still runs: the
 * race is forced, not hoped for. The benchmark never holds anything.
 *
 * <p>Spring wraps every {@code @Repository} in a proxy, and a proxy has its own, empty copies of
 * the fields. Tests therefore use the methods below, which the proxy passes on to the real object.
 */
class CountingPageQuery extends ProductPageQuery {

    private final AtomicInteger loads = new AtomicInteger();
    private final AtomicLong firstLoadDoneAt = new AtomicLong();
    private volatile Duration hold = Duration.ZERO;

    CountingPageQuery(JdbcClient jdbc) {
        super(jdbc);
    }

    @Override
    public Optional<ProductPage> load(String sku) {
        this.loads.incrementAndGet();
        if (!this.hold.isZero()) {
            try {
                Thread.sleep(this.hold);
            }
            catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        Optional<ProductPage> page = super.load(sku);
        this.firstLoadDoneAt.compareAndSet(0, System.nanoTime());
        return page;
    }

    int loads() {
        return this.loads.get();
    }

    /** System.nanoTime() when the first load returned, 0 before that. */
    long firstLoadDoneAt() {
        return this.firstLoadDoneAt.get();
    }

    void hold(Duration hold) {
        this.hold = hold;
    }

    void reset() {
        this.loads.set(0);
        this.firstLoadDoneAt.set(0);
        this.hold = Duration.ZERO;
    }
}
