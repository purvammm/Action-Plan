package in.rasoirush.order;

import java.util.List;

import javax.sql.DataSource;

import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.support.JdbcTransactionManager;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@Configuration
@ComponentScan
@EnableTransactionManagement   // @Transactional
@EnableCaching                 // @Cacheable
@EnableAsync                   // @Async
public class SelfInvocationApp {

    @Bean
    DataSource dataSource(Environment env) {
        String url = "jdbc:postgresql://" + env.getProperty("PGHOST", "localhost") + ":"
                + env.getProperty("PGPORT", "5432") + "/" + env.getProperty("PGDATABASE", "rasoi");
        return new DriverManagerDataSource(url, env.getProperty("PGUSER", "rasoi"), env.getProperty("PGPASSWORD", "rasoi"));
    }

    @Bean
    JdbcTransactionManager transactionManager(DataSource dataSource) { return new JdbcTransactionManager(dataSource); }

    @Bean
    JdbcClient jdbcClient(DataSource dataSource) { return JdbcClient.create(dataSource); }

    @Bean
    CacheManager cacheManager() { return new ConcurrentMapCacheManager("prices"); }

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext(SelfInvocationApp.class)) {
            JdbcClient jdbc = ctx.getBean(JdbcClient.class);
            jdbc.sql("create table orders (order_id text primary key, units int not null)").update();
            OrderService orders = ctx.getBean(OrderService.class);
            CheckoutFacade facade = ctx.getBean(CheckoutFacade.class);
            System.out.println("orderService bean: " + orders.getClass().getSimpleName());

            System.out.println("== @Transactional place(), called on this by OrderService.importAll()");
            orders.importAll(List.of("RR-PNQ-2027-000130", "RR-PNQ-2027-000131"), List.of(2, 3));
            System.out.println("   rows: " + rows(jdbc));
            System.out.println("== @Transactional place(), called through the proxy by CheckoutFacade.importAll()");
            facade.importAll(List.of("RR-PNQ-2027-000132", "RR-PNQ-2027-000133"), List.of(2, 3));
            System.out.println("   rows: " + rows(jdbc));

            System.out.println("== @Cacheable price(RR-SKU-0042), three baskets each way");
            for (int i = 0; i < 3; i++) orders.basketTotal("RR-SKU-0042", 2);
            System.out.println("   on this: " + orders.priceLookups() + " lookups");
            for (int i = 0; i < 3; i++) facade.basketTotal("RR-SKU-0042", 2);
            System.out.println("   through the proxy: " + (orders.priceLookups() - 3) + " lookup");

            System.out.println("== @Async sendSms()");
            System.out.println("   on this: ran on thread " + orders.confirm("Ananya"));
            System.out.println("   through the proxy: ran on thread " + facade.confirm("Ananya"));
        }
    }

    static List<String> rows(JdbcClient jdbc) {
        return jdbc.sql("select order_id from orders order by order_id").query(String.class).list();
    }
}
