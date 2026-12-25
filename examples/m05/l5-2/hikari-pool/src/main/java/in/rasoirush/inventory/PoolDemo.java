package in.rasoirush.inventory;

import java.sql.Connection;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import javax.sql.DataSource;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import com.zaxxer.hikari.HikariDataSource;

@Component
class PoolDemo implements ApplicationRunner {

    private final DataSource dataSource;
    private final JdbcClient jdbc;
    private final TransactionTemplate tx;

    PoolDemo(DataSource dataSource, JdbcClient jdbc, TransactionTemplate tx) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
        this.tx = tx;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        var pool = (HikariDataSource) dataSource;
        System.out.println(">> pool " + pool.getPoolName() + ": maximumPoolSize=" + pool.getMaximumPoolSize()
                + ", connectionTimeout=" + pool.getConnectionTimeout() + "ms, leakDetectionThreshold="
                + pool.getLeakDetectionThreshold() + "ms");
        System.out.println("== 1. A connection kept longer than leak-detection-threshold");
        stockReport();
        System.out.println("== 2. Four buyers, three connections, connection-timeout=1000ms");
        fourBuyers();
        System.out.println("== 3. Statements that run too long");
        timeouts();
    }

    // The bug: the connection is borrowed outside try-with-resources and held while the report "runs".
    void stockReport() throws Exception {
        Connection connection = dataSource.getConnection();
        try (var statement = connection.createStatement()) {
            statement.execute("select 1");
        }
        Thread.sleep(4_000);
        connection.close();
        System.out.println(">> report finished, connection returned after 4 s");
    }

    // Virtual threads are cheap, connections are not: the fourth buyer waits, then gives up.
    void fourBuyers() throws Exception {
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<String>> results = new ArrayList<>();
            for (int i = 1; i <= 4; i++) {
                String buyer = "buyer-" + i;
                long delay = i == 4 ? 200 : 0;
                results.add(executor.submit(() -> {
                    Thread.sleep(delay);
                    return jdbc.sql("select :buyer || ' held a connection for 2 s' from pg_sleep(2)")
                            .param("buyer", buyer)
                            .query(String.class)
                            .single();
                }));
            }
            for (Future<String> result : results) {
                try {
                    System.out.println(">> " + result.get());
                }
                catch (ExecutionException e) {
                    System.out.println(">> " + e.getCause().getClass().getSimpleName() + ": " + e.getCause().getMessage());
                    System.out.println("   caused by " + NestedExceptionUtils.getMostSpecificCause(e.getCause()));
                }
            }
        }
    }

    void timeouts() {
        try {
            jdbc.sql("select pg_sleep(3)").withQueryTimeout(1).query().singleValue();
        }
        catch (DataAccessException e) {
            System.out.println(">> JDBC query timeout 1 s: " + e.getClass().getSimpleName() + " / "
                    + NestedExceptionUtils.getMostSpecificCause(e).getMessage());
        }
        try {
            tx.execute(status -> {
                jdbc.sql("set local statement_timeout = '500ms'").update();
                return jdbc.sql("select pg_sleep(3)").query().singleValue();
            });
        }
        catch (DataAccessException e) {
            System.out.println(">> statement_timeout 500ms: " + e.getClass().getSimpleName() + " / "
                    + NestedExceptionUtils.getMostSpecificCause(e).getMessage());
        }
    }
}
