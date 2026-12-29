package in.rasoirush.order.verifyprobe;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import javax.sql.DataSource;

import com.jayway.jsonpath.JsonPath;

import net.ttddyy.dsproxy.QueryInfo;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * verify.sh copies this class into the project it checks, runs it with the build and deletes it
 * again. It looks for the two planted bugs on its own, whatever tests you wrote: the statements that
 * GET /orders sends (datasource-proxy 1.11.2), and whether GET /orders/{id} gives Rohan any of
 * Ananya's orders. The numbers go to target/verify-probe/checkpoint.csv.
 */
@SpringBootTest(properties = {
        "spring.main.banner-mode=off",
        "logging.level.root=WARN",
        "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR" })
@AutoConfigureMockMvc
@Import(CheckpointProbeTest.CountingDataSource.class)
class CheckpointProbeTest {

    static final String ANANYA = "8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042";
    static final String ROHAN = "5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456";
    static final int STATEMENT_LIMIT = 3;

    private static final ThreadLocal<List<String>> RECORDING = new ThreadLocal<>();
    private static final Pattern FROM = Pattern.compile("\\bfrom (\\w+)");

    @TestConfiguration(proxyBeanMethods = false)
    static class CountingDataSource {

        @Bean
        static BeanPostProcessor probeCountingDataSource() {
            return new BeanPostProcessor() {
                @Override
                public Object postProcessAfterInitialization(Object bean, String name) {
                    if (bean instanceof DataSource dataSource && name.equals("dataSource")) {
                        return ProxyDataSourceBuilder.create(dataSource).name("verify-probe")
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
    }

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Test
    void theOrderListDoesNotGrowWithTheOrders() throws UnsupportedEncodingException {
        int orders = count("select count(*) from orders where customer_id = ?");
        int lines = count("select count(*) from order_line l join orders o on o.id = l.order_id where o.customer_id = ?");

        List<String> statements = new ArrayList<>();
        MvcTestResult page = record(statements, () -> mvc.get().uri("/orders").with(as(ANANYA)).exchange());

        int status = page.getResponse().getStatus();
        String body = page.getResponse().getContentAsString(StandardCharsets.UTF_8);
        int listedOrders = status == 200 ? JsonPath.<List<Object>>read(body, "$[*].orderNumber").size() : 0;
        int listedLines = status == 200 ? JsonPath.<List<Object>>read(body, "$[*].lines[*]").size() : 0;
        report("listing,status,orders,lines,listed_orders,listed_lines,statements,limit,shapes",
                "listing,%d,%d,%d,%d,%d,%d,%d,%s".formatted(status, orders, lines, listedOrders, listedLines,
                        statements.size(), STATEMENT_LIMIT, shapes(statements)));

        assertThat(status).as("GET /orders as Ananya").isEqualTo(200);
        assertThat(listedOrders).as("orders listed").isEqualTo(orders);
        assertThat(listedLines).as("order lines listed").isEqualTo(lines);
        assertThat(statements.size()).as("SQL statements for GET /orders: %s", shapes(statements))
                .isLessThanOrEqualTo(STATEMENT_LIMIT);
    }

    @Test
    void noneOfAnanyasOrdersReachesRohan() {
        List<Long> ids = jdbc.sql("select id from orders where customer_id = ? order by id").param(ANANYA).query(Long.class).list();
        int leaked = 0;
        int notFound = 0;
        for (Long id : ids) {
            int status = mvc.get().uri("/orders/{id}", id).with(as(ROHAN)).exchange().getResponse().getStatus();
            if (status == 200) {
                leaked++;
            } else if (status == 404) {
                notFound++;
            }
        }
        int own = mvc.get().uri("/orders/{id}", ids.getFirst()).with(as(ANANYA)).exchange().getResponse().getStatus();
        report("ownership,checked,leaked,not_found,own_status", "ownership,%d,%d,%d,%d".formatted(ids.size(), leaked, notFound, own));

        assertThat(leaked).as("of Ananya's %d orders, Rohan read", ids.size()).isZero();
        assertThat(notFound).as("404 answers to Rohan").isEqualTo(ids.size());
        assertThat(own).as("Ananya reading her own order").isEqualTo(200);
    }

    private int count(String sql) {
        return jdbc.sql(sql).param(ANANYA).query(Integer.class).single();
    }

    private static RequestPostProcessor as(String subject) {
        return jwt().jwt(token -> token.subject(subject)).authorities(new SimpleGrantedAuthority("SCOPE_orders:read"));
    }

    private static <T> T record(List<String> statements, Supplier<T> work) {
        RECORDING.set(statements);
        try {
            return work.get();
        } finally {
            RECORDING.remove();
        }
    }

    /** For example "1 x orders" or "1 x orders; 20 x order_line". */
    private static String shapes(List<String> statements) {
        Map<String, Long> byTable = statements.stream().map(sql -> {
            Matcher from = FROM.matcher(sql.toLowerCase());
            return from.find() ? from.group(1) : sql.split("\\s+")[0].toLowerCase();
        }).collect(Collectors.groupingBy(table -> table, LinkedHashMap::new, Collectors.counting()));
        return byTable.entrySet().stream().map(e -> e.getValue() + " x " + e.getKey()).collect(Collectors.joining("; "));
    }

    private static void report(String header, String line) {
        try {
            Path csv = Path.of("target", "verify-probe", "checkpoint.csv");
            Files.createDirectories(csv.getParent());
            Files.writeString(csv, header + "\n" + line + "\n", StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
