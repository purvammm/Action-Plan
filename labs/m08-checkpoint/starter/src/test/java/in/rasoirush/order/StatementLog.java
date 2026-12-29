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

import net.ttddyy.dsproxy.QueryInfo;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;

import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;

/**
 * Wraps the application's DataSource with datasource-proxy 1.11.2 (as in the module 6 lab), so a
 * test can record every SQL statement that one piece of work sends on its thread.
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

    /** Runs the work on this thread (MockMvc requests run on the caller's thread) and records its SQL. */
    static <T> Recording<T> record(Supplier<T> work) {
        List<String> statements = new ArrayList<>();
        RECORDING.set(statements);
        try {
            return new Recording<>(work.get(), List.copyOf(statements));
        } finally {
            RECORDING.remove();
        }
    }

    record Recording<T>(T result, List<String> statements) {

        int count() {
            return statements.size();
        }

        /** For example "1 x orders; 20 x order_line". */
        String breakdown() {
            Map<String, Long> byShape = statements.stream()
                    .collect(Collectors.groupingBy(Recording::shape, LinkedHashMap::new, Collectors.counting()));
            return byShape.entrySet().stream().map(e -> e.getValue() + " x " + e.getKey()).collect(Collectors.joining("; "));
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
