package in.rasoirush.order;

import java.io.File;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.LoggerContext;
import org.hibernate.Version;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.SpringBootVersion;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.core.SpringVersion;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;
import tools.jackson.databind.json.JsonMapper;

/**
 * Runs the scenarios named on the command line, each on an empty schema, and writes the events
 * and the rows left to --out (one JSON object). record.sh normalises and merges the runs.
 */
@SpringBootApplication
public class PropagationApp {

    static final String ORDER = "RR-PNQ-2027-000123";

    public static void main(String[] args) {
        SpringApplication.run(PropagationApp.class, args).close();
    }

    @Bean
    ApplicationRunner scenarios(CheckoutService checkout, JdbcCheckoutService jdbcCheckout, JdbcClient jdbc, PlatformTransactionManager tm) {
        return args -> {
            Trace.jdbc = jdbc;
            jdbc.sql("create table if not exists coupon_redemption (order_number text, code text)").update();
            captureTransactionLogs();
            List<Object> results = new ArrayList<>();
            boolean nestedAllowed = ((AbstractPlatformTransactionManager) tm).isNestedTransactionAllowed();
            for (String scenario : args.getNonOptionArgs()) {
                jdbc.sql("truncate orders, audit_log, loyalty_points, coupon_redemption").update();
                Trace.start();
                Trace.add("call", "caller -> " + entry(scenario));
                String outcome = "returned normally";
                try {
                    switch (scenario) {
                        case "required-joins" -> checkout.placeWithLoyalty(ORDER);
                        case "required-inner-fails" -> checkout.placeIgnoringLoyaltyFailure(ORDER);
                        case "requires-new-inner-fails" -> checkout.placeWithFailingAudit(ORDER);
                        case "requires-new-outer-fails" -> checkout.placeThenPaymentTimesOut(ORDER);
                        case "self-invocation" -> checkout.placeWithSelfInvokedAudit(ORDER);
                        case "checked-default" -> checkout.placeWithDefaultRules(ORDER);
                        case "checked-rollback-for" -> checkout.placeWithRollbackFor(ORDER);
                        case "nested-jpa" -> checkout.placeWithCoupon(ORDER);
                        case "nested-jdbc" -> jdbcCheckout.placeWithCoupon(ORDER);
                        default -> throw new IllegalArgumentException(scenario);
                    }
                } catch (Exception e) {
                    outcome = e.getClass().getSimpleName() + ": " + e.getMessage();
                }
                Trace.add("result", "caller got: " + outcome);
                List<Map<String, Object>> events = Trace.stop();
                Map<String, Object> rows = new LinkedHashMap<>();
                rows.put("orders", jdbc.sql("select order_number || ' ' || status from orders order by id").query(String.class).list());
                rows.put("audit_log", jdbc.sql("select order_number || ' ' || event from audit_log order by id").query(String.class).list());
                rows.put("loyalty_points", jdbc.sql("select order_number || ' ' || points from loyalty_points order by id").query(String.class).list());
                rows.put("coupon_redemption", jdbc.sql("select order_number || ' ' || code from coupon_redemption").query(String.class).list());
                Map<String, Object> result = new LinkedHashMap<>();
                result.put("id", scenario.equals("nested-jpa") && nestedAllowed ? "nested-jpa-allowed" : scenario);
                result.put("nestedTransactionAllowed", nestedAllowed);
                result.put("outcome", outcome);
                result.put("events", events);
                result.put("rows", rows);
                results.add(result);
            }
            Map<String, Object> out = new LinkedHashMap<>();
            Map<String, Object> versions = new LinkedHashMap<>();
            versions.put("springBoot", SpringBootVersion.getVersion());
            versions.put("springFramework", SpringVersion.getVersion());
            versions.put("hibernate", Version.getVersionString());
            versions.put("postgresql", jdbc.sql("show server_version").query(String.class).single());
            versions.put("java", System.getProperty("java.vendor.version", System.getProperty("java.version")));
            out.put("versions", versions);
            out.put("scenarios", results);
            JsonMapper.builder().build().writeValue(new File(option(args, "out")), out);
        };
    }

    private static String entry(String scenario) {
        return switch (scenario) {
            case "required-joins" -> "CheckoutService.placeWithLoyalty";
            case "required-inner-fails" -> "CheckoutService.placeIgnoringLoyaltyFailure";
            case "requires-new-inner-fails" -> "CheckoutService.placeWithFailingAudit";
            case "requires-new-outer-fails" -> "CheckoutService.placeThenPaymentTimesOut";
            case "self-invocation" -> "CheckoutService.placeWithSelfInvokedAudit";
            case "checked-default" -> "CheckoutService.placeWithDefaultRules";
            case "checked-rollback-for" -> "CheckoutService.placeWithRollbackFor";
            case "nested-jpa" -> "CheckoutService.placeWithCoupon";
            case "nested-jdbc" -> "JdbcCheckoutService.placeWithCoupon";
            default -> scenario;
        };
    }

    private static String option(ApplicationArguments args, String name) {
        List<String> values = args.getOptionValues(name);
        if (values == null || values.isEmpty()) throw new IllegalArgumentException("--" + name + "=FILE is required");
        return values.getFirst();
    }

    /** Sends the DEBUG decisions of both transaction managers to Trace instead of the console. */
    private static void captureTransactionLogs() {
        LoggerContext context = (LoggerContext) LoggerFactory.getILoggerFactory();
        Trace.TxAppender appender = new Trace.TxAppender();
        appender.setContext(context);
        appender.start();
        for (String name : List.of("org.springframework.orm.jpa.JpaTransactionManager", "org.springframework.jdbc.support.JdbcTransactionManager")) {
            Logger logger = context.getLogger(name);
            logger.setLevel(Level.DEBUG);
            logger.setAdditive(false);
            logger.addAppender(appender);
        }
    }
}
