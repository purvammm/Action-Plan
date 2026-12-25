package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.fail;

import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

/** Stretch step: packers at Baner share one queue of pick tasks without waiting for each other. */
@InventoryTest
class PickQueueTest {

    static final String STORE = "PNQ-BANER";

    @Autowired
    PickQueue queue;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    TransactionTemplate tx;

    @BeforeEach
    void stretchStepDone() {
        try {
            queue.claimNext("NO-SUCH-STORE", "probe", 1);
        } catch (UnsupportedOperationException e) {
            Assumptions.abort("Stretch step 6 is optional and not done yet: " + e.getMessage());
        }
        jdbc.sql("delete from pick_task").update();
    }

    @Test
    void aSecondPackerSkipsTheTasksTheFirstIsHolding() throws Exception {
        addTasks(10);
        CompletableFuture<List<Long>> claimedByA = new CompletableFuture<>();
        CountDownLatch aMayCommit = new CountDownLatch(1);
        try (ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor()) {
            // Packer A claims five tasks and keeps its transaction, and so its row locks, open.
            Future<?> packerA = threads.submit(() -> tx.executeWithoutResult(status -> {
                claimedByA.complete(queue.claimNext(STORE, "packer-a", 5));
                awaitQuietly(aMayCommit);
            }));
            List<Long> a = claimedByA.get(5, TimeUnit.SECONDS);

            long started = System.nanoTime();
            Future<List<Long>> packerB = threads.submit(() -> queue.claimNext(STORE, "packer-b", 5));
            List<Long> b;
            try {
                b = packerB.get(2, TimeUnit.SECONDS);
            } catch (TimeoutException e) {
                fail("Packer B waited more than 2 s for the rows packer A holds: is SKIP LOCKED missing?");
                return;
            } finally {
                aMayCommit.countDown();
            }
            long waitedMs = Duration.ofNanos(System.nanoTime() - started).toMillis();
            packerA.get(5, TimeUnit.SECONDS);

            assertThat(a).hasSize(5);
            assertThat(b).hasSize(5).doesNotContainAnyElementsOf(a);
            System.out.printf(">> pick queue: packer A holds %s, packer B got %s in %d ms%n", a, b, waitedMs);
            LabReport.append("pick-queue.csv", "check,value", "packer_b_wait_ms," + waitedMs);
        }
    }

    @Test
    void fourPackersDrainTheQueueAndNoTaskIsPickedTwice() throws Exception {
        addTasks(120);
        Map<String, List<Long>> claims = new ConcurrentHashMap<>();
        try (ExecutorService threads = Executors.newVirtualThreadPerTaskExecutor()) {
            for (String packer : List.of("packer-a", "packer-b", "packer-c", "packer-d")) {
                threads.submit(() -> {
                    List<Long> mine = new ArrayList<>();
                    for (List<Long> batch = queue.claimNext(STORE, packer, 5); !batch.isEmpty();
                         batch = queue.claimNext(STORE, packer, 5)) {
                        mine.addAll(batch);
                    }
                    claims.put(packer, mine);
                    return null;
                });
            }
        }
        List<Long> all = claims.values().stream().flatMap(List::stream).toList();
        Map<String, Integer> perPacker = new TreeMap<>();
        claims.forEach((packer, ids) -> perPacker.put(packer, ids.size()));

        assertThat(all).hasSize(120);
        assertThat(new HashSet<>(all)).hasSize(120);
        assertThat(jdbc.sql("select count(*) from pick_task where status = 'PICKING'").query(Integer.class).single())
                .isEqualTo(120);
        System.out.printf(">> pick queue: 120 tasks claimed by %s, %d claimed twice%n", perPacker, all.size() - new HashSet<>(all).size());
        LabReport.append("pick-queue.csv", "check,value", "tasks_claimed," + all.size());
        LabReport.append("pick-queue.csv", "check,value", "claimed_twice," + (all.size() - new HashSet<>(all).size()));
    }

    private void addTasks(int count) {
        jdbc.sql("""
                insert into pick_task (store_code, order_no)
                select :store, format('RR-PNQ-2027-%s', lpad((122 + g)::text, 6, '0'))
                from generate_series(1, :count) g""")
                .param("store", STORE)
                .param("count", count)
                .update();
    }

    private static void awaitQuietly(CountDownLatch latch) {
        try {
            latch.await(10, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
