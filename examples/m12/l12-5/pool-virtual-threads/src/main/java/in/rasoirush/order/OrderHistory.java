package in.rasoirush.order;

import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.resilience.annotation.ConcurrencyLimit;
import org.springframework.resilience.annotation.ConcurrencyLimit.ThrottlePolicy;
import org.springframework.stereotype.Repository;

@Repository
class OrderHistory {

    record OrderSummary(String orderId, long totalPaise) {}

    private final JdbcClient jdbc;

    OrderHistory(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The "my orders" page: about 50 ms in PostgreSQL on match night (pg_sleep stands in for the slow plan). */
    @ConcurrencyLimit(limitString = "${orders.history.max-concurrent}", policy = ThrottlePolicy.REJECT)
    List<OrderSummary> recent(String customer) {
        return jdbc.sql("""
                select order_id, total_paise from orders
                where customer = :customer and (select pg_sleep(0.05)) is not null
                order by placed_at desc limit 5""")
                .param("customer", customer)
                .query(OrderSummary.class)
                .list();
    }
}
