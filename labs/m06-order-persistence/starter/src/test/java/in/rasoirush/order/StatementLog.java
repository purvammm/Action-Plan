package in.rasoirush.order;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import javax.sql.DataSource;

import net.ttddyy.dsproxy.QueryCountHolder;
import net.ttddyy.dsproxy.QueryInfo;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;

import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/**
 * Wraps the application's DataSource with datasource-proxy 1.11.2, which counts every statement
 * (per thread, in QueryCountHolder) and lets a test record the SQL text of one piece of work.
 */
@TestConfiguration(proxyBeanMethods = false)
class StatementLog {

    private static final ThreadLocal<List<String>> RECORDING = new ThreadLocal<>();
    private static final Pattern FROM = Pattern.compile("\\bfrom (\\w+)");
    private static final Pattern JOIN = Pattern.compile("\\bjoin (\\w+)");

    @Bean
    static BeanPostProcessor countingDataSource() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String name) {
                if (bean instanceof DataSource dataSource && name.equals("dataSource")) {
                    return ProxyDataSourceBuilder.create(dataSource)
                            .name("order-service")
                            .countQuery()
                            .afterQuery((execution, queries) -> {
                                List<String> recording = RECORDING.get();
                                if (recording != null) {
                                    queries.stream().map(QueryInfo::getQuery).forEach(recording::add);
                                }
                            })
                            .build();
                }
                return bean;
            }
        };
    }

    /** Runs the work on this thread and returns its result with every SQL statement it sent. */
    static <T> Recording<T> record(Supplier<T> work) {
        List<String> statements = new ArrayList<>();
        RECORDING.set(statements);
        QueryCountHolder.clear();
        try {
            T result = work.get();
            return new Recording<>(result, List.copyOf(statements), QueryCountHolder.getGrandTotal().getTotal());
        } finally {
            RECORDING.remove();
        }
    }

    record Recording<T>(T result, List<String> statements, long count) {

        /** For example "1 x orders join customer; 50 x order_line; 8 x product". */
        String breakdown() {
            Map<String, Long> byShape = statements.stream()
                    .collect(Collectors.groupingBy(Recording::shape, LinkedHashMap::new, Collectors.counting()));
            return byShape.entrySet().stream()
                    .map(e -> e.getValue() + " x " + e.getKey())
                    .collect(Collectors.joining("; "));
        }

        /** Each distinct statement once, select list collapsed: "50 x select ... from order_line l1_0 where ...". */
        List<String> distinct() {
            Map<String, Long> bySql = statements.stream()
                    .map(sql -> sql.replaceFirst("(?is)^select .*? from ", "select ... from "))
                    .collect(Collectors.groupingBy(sql -> sql, LinkedHashMap::new, Collectors.counting()));
            return bySql.entrySet().stream().map(e -> e.getValue() + " x " + e.getKey()).toList();
        }

        private static String shape(String sql) {
            String lower = sql.toLowerCase();
            Matcher from = FROM.matcher(lower);
            String table = from.find() ? from.group(1) : lower.split("\\s+")[0];
            List<String> joins = new ArrayList<>();
            Matcher join = JOIN.matcher(lower);
            while (join.find()) {
                joins.add(join.group(1));
            }
            return joins.isEmpty() ? table : table + " join " + String.join(", ", joins);
        }
    }
}
