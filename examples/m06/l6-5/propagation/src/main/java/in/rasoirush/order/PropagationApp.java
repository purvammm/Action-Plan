package in.rasoirush.order;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.simple.JdbcClient;

@SpringBootApplication
public class PropagationApp {

    public static void main(String[] args) {
        SpringApplication.run(PropagationApp.class, args).close();
    }

    @Bean
    ApplicationRunner demo(CheckoutService checkout, JdbcClient jdbc) {
        return args -> {
            for (String scenario : args.getNonOptionArgs()) {
                jdbc.sql("truncate orders, audit_log").update();
                System.out.println("== " + scenario);
                String n = "RR-PNQ-2027-000123";
                try {
                    switch (scenario) {
                        case "required-inner-fails" -> checkout.placeIgnoringLoyaltyFailure(n);
                        case "requires-new-inner-fails" -> checkout.placeWithFailingAudit(n);
                        case "requires-new-outer-fails" -> checkout.placeThenPaymentTimesOut(n);
                        case "self-invocation" -> checkout.placeWithSelfInvokedAudit(n);
                        default -> throw new IllegalArgumentException(scenario);
                    }
                } catch (RuntimeException e) {
                    System.out.println(">> caller got " + e.getClass().getSimpleName() + ": " + e.getMessage());
                }
                System.out.println(">> rows left: orders=" + jdbc.sql("select count(*) from orders").query(Long.class).single()
                        + ", audit_log=" + jdbc.sql("select coalesce(string_agg(event, ','), 'none') from audit_log").query(String.class).single());
            }
        };
    }
}
