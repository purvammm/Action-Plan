package in.rasoirush.order;

import javax.sql.DataSource;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.support.JdbcTransactionManager;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@Configuration
@ComponentScan
@EnableTransactionManagement
public class EventsApp {

    @Bean   // no pool: a new connection per call, fine for a demo, never for a service
    DataSource dataSource(Environment env) {
        String url = "jdbc:postgresql://" + env.getProperty("PGHOST", "localhost") + ":"
                + env.getProperty("PGPORT", "5432") + "/" + env.getProperty("PGDATABASE", "rasoi");
        return new DriverManagerDataSource(url, env.getProperty("PGUSER", "rasoi"), env.getProperty("PGPASSWORD", "rasoi"));
    }

    @Bean
    JdbcTransactionManager transactionManager(DataSource dataSource) { return new JdbcTransactionManager(dataSource); }

    @Bean
    JdbcClient jdbcClient(DataSource dataSource) { return JdbcClient.create(dataSource); }

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext(EventsApp.class)) {
            JdbcClient jdbc = ctx.getBean(JdbcClient.class);
            jdbc.sql("create table orders (order_id text primary key, customer text, store text, units int)").update();
            jdbc.sql("create table stock (store text, sku text, units int, primary key (store, sku))").update();
            jdbc.sql("insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 5), ('BLR-HSR', 'RR-SKU-0042', 1)").update();
            OrderService orders = ctx.getBean(OrderService.class);

            System.out.println("== A. Ananya orders 2 x RR-SKU-0042 at PNQ-BANER (5 in stock)");
            orders.place("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", 2);
            printOrders(jdbc);

            System.out.println("== B. Rohan orders 3 x RR-SKU-0042 at BLR-HSR (1 in stock)");
            try {
                orders.place("RR-BLR-2027-000124", "Rohan", "BLR-HSR", 3);
            } catch (IllegalStateException e) {
                System.out.println("   caller sees " + e.getClass().getSimpleName() + ": " + e.getMessage());
            }
            printOrders(jdbc);

            System.out.println("== C. an admin import of Meera's order, no transaction");
            orders.importOrder("RR-HYD-2027-000125", "Meera", "HYD-GACHI", 1);
            printOrders(jdbc);
            System.out.println("SMS sent: " + ctx.getBean(OrderListeners.class).smsSent());
        }
    }

    static void printOrders(JdbcClient jdbc) {
        System.out.println("   orders table: " + jdbc.sql("select order_id from orders order by order_id").query(String.class).list());
    }
}
