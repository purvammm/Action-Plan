package in.rasoirush.delivery;

import java.sql.SQLException;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.event.EventListener;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.resilience.retry.MethodRetryEvent;
import org.springframework.stereotype.Component;

@Component
class BreakDemo implements ApplicationRunner {

    private final RiderShiftService shifts;
    private final JdbcClient jdbc;

    BreakDemo(RiderShiftService shifts, JdbcClient jdbc) {
        this.shifts = shifts;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        jdbc.sql("""
                create table rider (name text primary key, store_code text not null, on_shift boolean not null);
                insert into rider values ('Imran', 'PNQ-BANER', true), ('Kavya', 'PNQ-BANER', true)""").update();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<String>> results = List.of(
                    executor.submit(() -> shifts.requestBreak("Imran")),
                    executor.submit(() -> shifts.requestBreak("Kavya")));
            // Which rider wins depends on timing, so the outcomes are printed in sorted order.
            results.stream().map(BreakDemo::outcome).sorted().forEach(o -> System.out.println(">> break " + o));
        }
        System.out.println(">> riders on shift at PNQ-BANER: " + jdbc
                .sql("select count(*) from rider where store_code = 'PNQ-BANER' and on_shift").query(Integer.class).single());
    }

    // Published by the retry interceptor for every failure it sees.
    @EventListener
    void onRetry(MethodRetryEvent event) {
        Throwable failure = event.getFailure();
        SQLException cause = (SQLException) NestedExceptionUtils.getMostSpecificCause(failure);
        System.out.println(">> retrying " + event.getMethod().getName() + " after " + failure.getClass().getSimpleName()
                + " (SQLState " + cause.getSQLState() + "): " + cause.getMessage().lines().findFirst().orElse(""));
    }

    private static String outcome(Future<String> f) {
        try {
            return f.get();
        } catch (Exception e) {
            return "failed: " + e.getCause();
        }
    }
}
