package in.rasoirush.shop.loyalty;

import in.rasoirush.shop.order.OrderPlaced;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
class PointsAwarder {

    private final JdbcClient jdbc;

    PointsAwarder(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @ApplicationModuleListener(id = "loyalty.points")
    void on(OrderPlaced event) {
        jdbc.sql("insert into loyalty_points (order_id, points) values (?, ?)")
                .params(event.orderId(), event.total().intValue() / 10).update();
    }
}
