package in.rasoirush.inventory;

import java.util.concurrent.CountDownLatch;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.NestedRuntimeException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class PessimisticLockApp {

    public static void main(String[] args) {
        SpringApplication.run(PessimisticLockApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(StockRepository stock, TransactionTemplate tx, JdbcClient jdbc) {
        return args -> {
            for (boolean nowait : new boolean[] {false, true}) {
                stock.deleteAll();
                stock.save(new Stock("RR-SKU-0042", "PNQ-BANER", 1));   // the last 500 ml toned milk
                System.out.println(nowait
                        ? "== 2. NOWAIT: buyer-B fails at once instead of waiting"
                        : "== 1. PESSIMISTIC_WRITE: two buyers, one unit of RR-SKU-0042 at PNQ-BANER");
                SqlLog.on = true;
                CountDownLatch aHoldsLock = new CountDownLatch(1);
                CountDownLatch bFinished = new CountDownLatch(1);

                Thread a = Thread.ofPlatform().name("buyer-A").start(() -> tx.executeWithoutResult(s -> {
                    Stock row = stock.findBySkuAndStoreCode("RR-SKU-0042", "PNQ-BANER").orElseThrow();
                    System.out.println(">> buyer-A holds the row lock, quantity " + row.quantity);
                    aHoldsLock.countDown();
                    if (nowait) await(bFinished);
                    else waitUntilALockIsAwaited(jdbc);
                    row.quantity -= 1;
                    System.out.println(">> buyer-A reserved 1 and commits");
                }));

                Thread b = Thread.ofPlatform().name("buyer-B").start(() -> {
                    await(aHoldsLock);
                    try {
                        tx.executeWithoutResult(s -> {
                            Stock row = (nowait ? stock.findNowaitBySkuAndStoreCode("RR-SKU-0042", "PNQ-BANER")
                                                : stock.findBySkuAndStoreCode("RR-SKU-0042", "PNQ-BANER")).orElseThrow();
                            System.out.println(">> buyer-B got the lock after buyer-A committed, quantity " + row.quantity
                                    + (row.quantity == 0 ? ": sold out, nothing oversold" : ""));
                        });
                    } catch (NestedRuntimeException e) {
                        System.out.println(">> buyer-B got " + e.getClass().getSimpleName() + ": " + e.getMostSpecificCause().getMessage());
                    } finally {
                        bFinished.countDown();
                    }
                });
                a.join();
                b.join();
                SqlLog.on = false;
                System.out.println(">> quantity left: " + jdbc.sql("select quantity from stock").query(Integer.class).single());
            }
        };
    }

    /** Polls PostgreSQL until another session is blocked on a lock (buyer-B queueing behind buyer-A). */
    static void waitUntilALockIsAwaited(JdbcClient jdbc) {
        String sql = "select count(*) from pg_stat_activity where wait_event_type = 'Lock' and datname = current_database()";
        while (jdbc.sql(sql).query(Long.class).single() == 0) sleep(20);
        System.out.println(">> pg_stat_activity: one session is waiting with wait_event_type = Lock");
    }

    static void await(CountDownLatch latch) {
        try { latch.await(); } catch (InterruptedException e) { throw new IllegalStateException(e); }
    }

    static void sleep(long millis) {
        try { Thread.sleep(millis); } catch (InterruptedException e) { throw new IllegalStateException(e); }
    }
}
