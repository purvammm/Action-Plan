package in.rasoirush.order;

import in.rasoirush.order.saga.PlaceOrderSaga;
import in.rasoirush.order.saga.PlaceOrderSaga.Order;
import in.rasoirush.participants.PaySetuGateway;
import java.math.BigDecimal;
import java.time.Duration;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class SagaDemo implements ApplicationRunner {

    private final PlaceOrderSaga saga;
    private final PaySetuGateway paySetu;
    private final DemoClock clock;
    private final JdbcClient jdbc;

    SagaDemo(PlaceOrderSaga saga, PaySetuGateway paySetu, DemoClock clock, JdbcClient jdbc) {
        this.saga = saga;
        this.paySetu = paySetu;
        this.clock = clock;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        // 19:00 three orders start
        saga.start(new Order("RR-PNQ-2027-000123", "Ananya", "ananya@upi", "PNQ-BANER", "RR-SKU-0042", 2, new BigDecimal("60.00")));
        saga.start(new Order("RR-BLR-2027-000124", "Rohan", "blocked.payer@upi", "BLR-HSR", "RR-SKU-0042", 3, new BigDecimal("90.00")));
        saga.start(new Order("RR-HYD-2027-000125", "Meera", "meera@upi", "HYD-GACHI", "RR-SKU-0042", 1, new BigDecimal("30.00")));
        clock.advance(Duration.ofMinutes(1));                   // 19:01 PaySetu redelivers Ananya's callback
        saga.onPaymentCaptured("RR-PNQ-2027-000123");
        clock.advance(Duration.ofMinutes(10));                  // 19:11 the sweeper runs
        saga.sweepStuckSagas();
        clock.advance(Duration.ofMinutes(3));                   // 19:14 PaySetu captures late and calls back
        paySetu.captureLate("RR-HYD-2027-000125", new BigDecimal("30.00"));
        saga.onPaymentCaptured("RR-HYD-2027-000125");

        System.out.println("== saga_log");
        jdbc.sql("select to_char(at, 'HH24:MI'), order_id, entry from saga_log order by id")
                .query((rs, n) -> "  " + rs.getString(1) + "  " + rs.getString(2) + "  " + rs.getString(3))
                .list().forEach(System.out::println);
        System.out.println("== consistency check");
        jdbc.sql("""
                select o.order_id, o.status, s.state, coalesce(r.status, '-'), coalesce(p.status, '-'), st.units
                from orders o join saga s using (order_id)
                left join reservation r using (order_id)
                left join payment p using (order_id)
                join stock st on st.store = r.store and st.sku = r.sku
                order by o.order_id""")
                .query((rs, n) -> String.format("  %s  order %-9s saga %-9s stock %-8s payment %-8s units left %d",
                        rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getInt(6)))
                .list().forEach(System.out::println);
    }
}
