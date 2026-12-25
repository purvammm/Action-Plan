package in.rasoirush.order;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private static final BigDecimal FREE_FROM = new BigDecimal("199.00");
    private static final BigDecimal FEE = new BigDecimal("25.00");

    private final OrderRepository orders;
    private final PaySetuClient paySetu;
    private final JdbcClient jdbc;
    private final Clock clock;

    public OrderService(OrderRepository orders, PaySetuClient paySetu, JdbcClient jdbc, Clock clock) {
        this.orders = orders;
        this.paySetu = paySetu;
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Transactional
    public OrderView place(PlaceOrderRequest request) {
        BigDecimal subtotal = request.lines().stream()
                .map(l -> l.unitPrice().multiply(BigDecimal.valueOf(l.quantity())))
                .reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, RoundingMode.HALF_EVEN);
        BigDecimal total = subtotal.compareTo(FREE_FROM) >= 0 ? subtotal : subtotal.add(FEE);
        long next = jdbc.sql("select nextval('order_number_seq')").query(Long.class).single();
        String number = "RR-%s-2027-%06d".formatted(request.storeCode().substring(0, 3), next);
        PaySetuClient.Collection paid = paySetu.collect(number, total, request.upiVpa());
        Order.Status status = "CAPTURED".equals(paid.status()) ? Order.Status.PLACED : Order.Status.PAYMENT_FAILED;
        Order order = new Order(number, request.customer(), request.storeCode(), total, status,
                Instant.now(clock), paid.reference());
        return orders.save(order).toView();
    }

    @Transactional(readOnly = true)
    public Optional<OrderView> find(String orderNumber) {
        return orders.findByOrderNumber(orderNumber).map(Order::toView);
    }
}
