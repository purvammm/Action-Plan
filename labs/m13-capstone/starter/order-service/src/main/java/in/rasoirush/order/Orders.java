package in.rasoirush.order;

import in.rasoirush.order.outbox.Outbox;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Year;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.ErrorResponseException;

@Service
public class Orders {

    public record NewOrder(
            @NotBlank String customerId,
            @Pattern(regexp = "PNQ-BANER|PNQ-KOTHRUD|BLR-HSR|HYD-GACHI") String storeCode,
            @NotBlank @Pattern(regexp = "RR-SKU-\\d{4}") String sku,
            @Min(1) @Max(10) int quantity,
            @NotBlank @Pattern(regexp = "[a-z0-9.\\-]{2,64}@[a-z]{2,32}") String vpa) {
        String fingerprint() {
            return customerId + "|" + storeCode + "|" + sku + "|" + quantity + "|" + vpa;
        }
    }

    public record Order(String orderId, String customerId, String storeCode, String sku, int quantity, String vpa,
            BigDecimal unitPrice, BigDecimal total, String status, String reason) {}

    public record Accepted(Order order, boolean replayed) {}

    private final JdbcClient jdbc;
    private final Outbox outbox;
    private final Clock clock;
    private final Duration lease;
    private final Duration deadline;

    Orders(JdbcClient jdbc, Outbox outbox, Clock clock, @Value("${rr.saga.lease:10s}") Duration lease,
            @Value("${rr.saga.deadline:2m}") Duration deadline) {
        this.jdbc = jdbc;
        this.outbox = outbox;
        this.clock = clock;
        this.lease = lease;
        this.deadline = deadline;
    }

    // One transaction: the order, its saga (leased to this request) and the OrderPlaced event.
    @Transactional
    public Accepted accept(String key, NewOrder request) {
        Optional<Order> earlier = byKey(key, request);
        if (earlier.isPresent()) {
            return new Accepted(earlier.get(), true);
        }
        long number = jdbc.sql("select nextval('order_number')").query(Long.class).single();
        String orderId = "RR-%s-%d-%06d".formatted(request.storeCode().substring(0, 3), Year.now(clock).getValue(), number);
        int inserted = jdbc.sql("""
                insert into orders (order_id, idempotency_key, fingerprint, customer_id, store_code, sku, quantity, vpa, status)
                values (:id, :key, :fingerprint, :customer, :store, :sku, :qty, :vpa, 'PENDING')
                on conflict (idempotency_key) do nothing""")
                .param("id", orderId).param("key", key).param("fingerprint", request.fingerprint())
                .param("customer", request.customerId()).param("store", request.storeCode()).param("sku", request.sku())
                .param("qty", request.quantity()).param("vpa", request.vpa())
                .update();
        if (inserted == 0) {                       // the same key, committed by a concurrent request a moment ago
            return new Accepted(byKey(key, request).orElseThrow(), true);
        }
        var now = clock.instant();
        jdbc.sql("""
                insert into saga (order_id, state, next_attempt_at, deadline)
                values (:id, 'STARTED', :lease, :deadline)""")
                .param("id", orderId).param("lease", Timestamp.from(now.plus(lease)))
                .param("deadline", Timestamp.from(now.plus(deadline)))
                .update();
        Order order = find(orderId).orElseThrow();
        outbox.add("OrderPlaced", order);
        return new Accepted(order, false);
    }

    public Optional<Order> find(String orderId) {
        return jdbc.sql("select * from orders where order_id = :id").param("id", orderId).query(Orders::order).optional();
    }

    public Order price(String orderId, BigDecimal unitPrice) {
        jdbc.sql("""
                update orders set unit_price = :unit, total = :unit * quantity, updated_at = now()
                where order_id = :id and total is null""")
                .param("unit", unitPrice.setScale(2, RoundingMode.HALF_EVEN)).param("id", orderId).update();
        return find(orderId).orElseThrow();
    }

    private Optional<Order> byKey(String key, NewOrder request) {
        var found = jdbc.sql("select fingerprint, order_id from orders where idempotency_key = :key").param("key", key)
                .query((rs, n) -> new String[] {rs.getString(1), rs.getString(2)}).optional();
        if (found.isPresent() && !found.get()[0].equals(request.fingerprint())) {
            throw new ErrorResponseException(HttpStatus.UNPROCESSABLE_CONTENT, ProblemDetail.forStatusAndDetail(
                    HttpStatus.UNPROCESSABLE_CONTENT, "Idempotency-Key " + key + " was used for a different order"), null);
        }
        return found.flatMap(f -> find(f[1]));
    }

    private static Order order(ResultSet rs, int row) throws SQLException {
        return new Order(rs.getString("order_id"), rs.getString("customer_id"), rs.getString("store_code"), rs.getString("sku"),
                rs.getInt("quantity"), rs.getString("vpa"), rs.getBigDecimal("unit_price"), rs.getBigDecimal("total"),
                rs.getString("status"), rs.getString("reason"));
    }
}
