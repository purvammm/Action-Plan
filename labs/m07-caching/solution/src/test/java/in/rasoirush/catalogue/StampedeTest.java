package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * Step 4: toned milk is on the home screen for the Diwali sale, and its page has expired. A hundred
 * readers arrive at once. The first load is held for 300 ms, and the test checks that every reader
 * started before it finished, so each run is the same race.
 */
@CatalogueTest
class StampedeTest {

    static final int READERS = 100;

    @Autowired ProductPages pages;
    @Autowired TestSupport.SyncAnnotatedPages syncPages;
    @Autowired JdbcClient jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired CountingPageQuery query;

    @BeforeEach
    void reset() {
        TestSupport.reset(this.jdbc, this.redis, this.query);
        this.query.hold(Duration.ofMillis(300));
    }

    @Test
    void aHundredColdReadsMakeOneDatabaseLoad() throws Exception {
        Set<BigDecimal> prices = stampede((sku) -> this.pages.page(sku).orElseThrow().price());
        report("per-key lock");

        assertThat(prices).containsExactly(new BigDecimal("30.00"));
        assertThat(this.query.loads()).as("loads from PostgreSQL for %d cold reads", READERS).isEqualTo(1);
    }

    /** The control: sync = true on a Redis cache, which the lesson recorded loading once per caller. */
    @Test
    void syncTrueOnRedisLoadsOncePerCaller() throws Exception {
        stampede((sku) -> this.syncPages.page(sku).price());
        report("@Cacheable(sync = true)");

        assertThat(this.query.loads()).as("loads with @Cacheable(sync = true) on Redis").isEqualTo(READERS);
    }

    @Test
    void theLockIsGoneOnceThePageIsCached() throws Exception {
        stampede((sku) -> this.pages.page(sku).orElseThrow().price());

        assertThat(this.redis.hasKey("lock:product-pages::RR-SKU-0042")).isFalse();
        assertThat(this.redis.hasKey("product-pages::RR-SKU-0042")).isTrue();
    }

    /** One line for verify.sh, printed before the assertions so that a failing run reports its count too. */
    private void report(String protection) {
        int loads = this.query.loads();
        System.out.println(">> stampede, " + protection + ": " + READERS + " cold reads, " + loads
                + (loads == 1 ? " load" : " loads") + " from PostgreSQL");
    }

    private Set<BigDecimal> stampede(Function<String, BigDecimal> read) throws Exception {
        Set<BigDecimal> prices = ConcurrentHashMap.newKeySet();
        AtomicLong lastStart = new AtomicLong();
        CountDownLatch gate = new CountDownLatch(1);
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < READERS; i++) {
                executor.submit(() -> {
                    gate.await();
                    lastStart.accumulateAndGet(System.nanoTime(), Math::max);
                    prices.add(read.apply("RR-SKU-0042"));
                    return null;
                });
            }
            gate.countDown();
        }
        assertThat(lastStart.get()).as("every reader started while the first load was still running")
                .isLessThan(this.query.firstLoadDoneAt());
        return prices;
    }
}
