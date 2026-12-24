package in.rasoirush.order;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import net.ttddyy.dsproxy.ExecutionInfo;
import net.ttddyy.dsproxy.QueryInfo;
import net.ttddyy.dsproxy.listener.QueryExecutionListener;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;
import org.springframework.beans.factory.config.BeanPostProcessor;

/** Counts JDBC round trips through datasource-proxy: one entry per execute() or executeBatch(). */
final class JdbcCounter implements QueryExecutionListener {

    record Execution(String sql, boolean batch, int batchSize) {}

    private static final List<Execution> executions = new ArrayList<>();
    private static volatile boolean on;

    /** Wraps the auto-configured DataSource (HikariCP) in a counting proxy. */
    static BeanPostProcessor wrapDataSource() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String name) {
                return bean instanceof DataSource ds && name.equals("dataSource")
                        ? ProxyDataSourceBuilder.create(ds).name("rasoi").listener(new JdbcCounter()).build()
                        : bean;
            }
        };
    }

    @Override public void beforeQuery(ExecutionInfo info, List<QueryInfo> queries) {}

    @Override
    public void afterQuery(ExecutionInfo info, List<QueryInfo> queries) {
        if (on) synchronized (executions) {
            executions.add(new Execution(queries.getFirst().getQuery(), info.isBatch(), info.getBatchSize()));
        }
    }

    static void start() { synchronized (executions) { executions.clear(); } on = true; }

    /** Prints round trips per SQL string, with the batch sizes when batched. */
    static void stopAndPrint() {
        on = false;
        Map<String, List<Execution>> bySql = new LinkedHashMap<>();
        synchronized (executions) { executions.forEach(e -> bySql.computeIfAbsent(e.sql(), k -> new ArrayList<>()).add(e)); }
        bySql.forEach((sql, list) -> System.out.printf("   %3d round trip(s)%s: %s%n", list.size(),
                list.getFirst().batch() ? " as batches of " + list.stream().map(Execution::batchSize).toList() : "", sql));
    }
}
