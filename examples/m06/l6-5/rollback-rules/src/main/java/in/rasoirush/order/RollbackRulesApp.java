package in.rasoirush.order;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.transaction.autoconfigure.TransactionManagerCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;

@SpringBootApplication
public class RollbackRulesApp {

    public static void main(String[] args) {
        SpringApplication.run(RollbackRulesApp.class, args).close();
    }

    /** JpaTransactionManager refuses NESTED unless you opt in (JDBC savepoints only). */
    @Bean
    @ConditionalOnProperty("demo.nested-allowed")
    TransactionManagerCustomizer<JpaTransactionManager> allowNested() {
        return tm -> tm.setNestedTransactionAllowed(true);
    }

    @Bean
    ApplicationRunner demo(CheckoutService checkout, JdbcClient jdbc, PlatformTransactionManager tm) {
        return args -> {
            jdbc.sql("create table if not exists coupon_redemption (order_number text, code text)").update();
            String n = "RR-PNQ-2027-000123";
            for (String scenario : args.getNonOptionArgs()) {
                jdbc.sql("truncate orders, coupon_redemption").update();
                if (scenario.equals("read-only")) jdbc.sql("insert into orders (id, order_number, status) values (1, ?, 'PLACED')").param(n).update();
                System.out.println("== " + scenario + (scenario.equals("nested")
                        ? " (nestedTransactionAllowed=" + ((AbstractPlatformTransactionManager) tm).isNestedTransactionAllowed() + ")" : ""));
                try {
                    switch (scenario) {
                        case "checked-default" -> checkout.placeWithDefaultRules(n);
                        case "checked-rollback-for" -> checkout.placeWithRollbackFor(n);
                        case "event-commit" -> checkout.placeAndPublish(n, false);
                        case "event-rollback" -> checkout.placeAndPublish(n, true);
                        case "read-only" -> checkout.tryToWriteInReadOnly(n);
                        case "nested" -> checkout.placeWithCoupon(n);
                        default -> throw new IllegalArgumentException(scenario);
                    }
                } catch (Exception e) {
                    System.out.println(">> caller got " + e.getClass().getSimpleName() + ": " + e.getMessage());
                }
                System.out.println(">> rows left: orders=" + jdbc.sql("select coalesce(string_agg(status, ','), 'none') from orders").query(String.class).single()
                        + ", coupon_redemption=" + jdbc.sql("select count(*) from coupon_redemption").query(Long.class).single());
            }
        };
    }
}
