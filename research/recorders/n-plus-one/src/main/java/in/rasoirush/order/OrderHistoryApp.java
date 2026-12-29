package in.rasoirush.order;

import java.io.File;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.sql.DataSource;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import net.ttddyy.dsproxy.support.ProxyDataSource;
import net.ttddyy.dsproxy.support.ProxyDataSourceBuilder;
import org.hibernate.Version;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.SpringBootVersion;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

/**
 * Seeds two customers, then renders each one's order-history page with the strategies named on
 * the command line, recording what the page touched and every statement that reached PostgreSQL.
 */
@SpringBootApplication
public class OrderHistoryApp {

    static final long ANANYA = 1L;
    static final long ROHAN = 2L;

    public static void main(String[] args) {
        SpringApplication.run(OrderHistoryApp.class, args).close();
    }

    /** Wraps Boot's DataSource so that every statement passes through SqlTrace. */
    @Bean
    static BeanPostProcessor traceDataSource() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String name) {
                if (bean instanceof DataSource ds && !(bean instanceof ProxyDataSource)) {
                    return ProxyDataSourceBuilder.create("orders", ds).listener(SqlTrace.QUERIES)
                            .proxyResultSet().methodListener(SqlTrace.ROWS).build();
                }
                return bean;
            }
        };
    }

    @Bean
    ApplicationRunner demo(OrderRepository orders, TransactionTemplate tx, EntityManager em, EntityManagerFactory emf,
            JdbcClient jdbc, Environment env) {
        return args -> {
            tx.executeWithoutResult(s -> seed(em));
            SqlTrace.units = emf.getPersistenceUnitUtil();
            List<Object> runs = new ArrayList<>();
            for (long customer : List.of(ANANYA, ROHAN)) {
                for (String strategy : args.getNonOptionArgs()) {
                    tx.setReadOnly(true);
                    SqlTrace.start();
                    List<String> page = tx.execute(s -> switch (strategy) {
                        case "lazy", "batch" -> {
                            SqlTrace.java("orders.findByCustomerIdOrderByPlacedAtDesc(" + customer + ")");
                            yield render(orders.findByCustomerIdOrderByPlacedAtDesc(customer));
                        }
                        case "join-fetch" -> {
                            SqlTrace.java("orders.findHistoryWithJoinFetch(" + customer + ")");
                            yield render(orders.findHistoryWithJoinFetch(customer));
                        }
                        case "entity-graph" -> {
                            SqlTrace.java("orders.findWithLinesByCustomerIdOrderByPlacedAtDesc(" + customer + ")");
                            yield render(orders.findWithLinesByCustomerIdOrderByPlacedAtDesc(customer));
                        }
                        case "projection" -> {
                            SqlTrace.java("orders.findHistoryRows(" + customer + ")");
                            yield renderRows(orders.findHistoryRows(customer));
                        }
                        default -> throw new IllegalArgumentException(strategy);
                    });
                    List<Map<String, Object>> events = SqlTrace.stop();
                    Map<String, Object> run = new LinkedHashMap<>();
                    run.put("customer", customer == ANANYA ? "ananya" : "rohan");
                    run.put("strategy", strategy);
                    run.put("batchSize", env.getProperty("spring.jpa.properties.hibernate.default_batch_fetch_size"));
                    run.put("orders", page.size());
                    run.put("firstLine", page.getFirst());
                    run.put("events", events);
                    runs.add(run);
                }
            }
            Map<String, Object> out = new LinkedHashMap<>();
            Map<String, Object> versions = new LinkedHashMap<>();
            versions.put("springBoot", SpringBootVersion.getVersion());
            versions.put("hibernate", Version.getVersionString());
            versions.put("postgresql", jdbc.sql("show server_version").query(String.class).single());
            versions.put("java", System.getProperty("java.vendor.version", System.getProperty("java.version")));
            out.put("versions", versions);
            Map<String, Object> seed = new LinkedHashMap<>();
            for (long customer : List.of(ANANYA, ROHAN)) {
                seed.put(customer == ANANYA ? "ananya" : "rohan", jdbc.sql("""
                        select c.name, c.pin_code, count(distinct o.id) as orders, count(l.id) as lines,
                               count(distinct l.product_sku) as products
                        from customer c join orders o on o.customer_id = c.id join order_line l on l.order_id = o.id
                        where c.id = ? group by c.name, c.pin_code""").param(customer).query().singleRow());
            }
            out.put("seed", seed);
            out.put("runs", runs);
            JsonMapper.builder().build().writeValue(new File(option(args, "out")), out);
        };
    }

    // snippet:render
    /** What the history page does with entities: walk the lazy associations. */
    static List<String> render(List<Order> history) {
        List<String> page = new ArrayList<>();
        for (Order o : history) {
            SqlTrace.java("o.getLines() for " + o.getOrderNumber());
            List<String> items = new ArrayList<>();
            for (OrderLine l : o.getLines()) {
                SqlTrace.java("l.getProduct().getName() for " + SqlTrace.id(l.getProduct()));
                items.add(l.getProduct().getName() + " x " + l.getQuantity());
            }
            page.add(o.getOrderNumber() + " " + String.join(", ", items));
        }
        return page;
    }
    // end

    static List<String> renderRows(List<OrderLineRow> rows) {
        Map<String, String> byOrder = new LinkedHashMap<>();
        for (OrderLineRow r : rows) byOrder.merge(r.orderNumber(), r.productName() + " x " + r.quantity(), (a, b) -> a + ", " + b);
        return byOrder.entrySet().stream().map(e -> e.getKey() + " " + e.getValue()).toList();
    }

    /**
     * Ananya (Baner, 411045): 10 Diwali-week orders with 3 lines each over 3 products, as in the
     * lesson. Rohan (HSR Layout, 560102): 50 orders with 5 lines each over all 7 catalogue products.
     */
    static void seed(EntityManager em) {
        List<Product> catalogue = List.of(
                new Product("RR-SKU-0042", "Toned milk 500 ml"),
                new Product("RR-SKU-0107", "Paneer 200 g"),
                new Product("RR-SKU-0230", "Brown bread 400 g"),
                new Product("RR-SKU-0311", "Curd 400 g"),
                new Product("RR-SKU-0518", "Whole wheat atta 5 kg"),
                new Product("RR-SKU-0725", "Paneer tikka meal kit (serves 2)"),
                new Product("RR-SKU-0866", "Basmati rice 1 kg"));
        catalogue.forEach(em::persist);
        Customer ananya = new Customer(ANANYA, "Ananya", "411045");
        Customer rohan = new Customer(ROHAN, "Rohan", "560102");
        em.persist(ananya);
        em.persist(rohan);
        List<Product> ananyas = List.of(catalogue.get(0), catalogue.get(2), catalogue.get(5));
        Instant diwali = Instant.parse("2027-10-25T04:30:00Z");
        for (int i = 0; i < 10; i++) {
            Order o = new Order("RR-PNQ-2027-%06d".formatted(123 + i), ananya, diwali.plusSeconds(3600L * i));
            for (int k = 0; k < 3; k++) o.addLine(ananyas.get(k), 1 + (i + k) % 3);
            em.persist(o);
        }
        Instant start = Instant.parse("2027-08-01T06:00:00Z");
        for (int i = 0; i < 50; i++) {
            Order o = new Order("RR-BLR-2027-%06d".formatted(201 + i), rohan, start.plusSeconds(86_400L * i));
            for (int k = 0; k < 5; k++) o.addLine(catalogue.get((i + k) % 7), 1 + (i * k) % 3);
            em.persist(o);
        }
    }

    private static String option(ApplicationArguments args, String name) {
        List<String> values = args.getOptionValues(name);
        if (values == null || values.isEmpty()) throw new IllegalArgumentException("--" + name + "=FILE is required");
        return values.getFirst();
    }
}
