package in.rasoirush.shop.notification;

import in.rasoirush.shop.order.OrderPlaced;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
class SmsSender {

    private final JdbcClient jdbc;
    private final SmsGateway gateway;

    SmsSender(JdbcClient jdbc, SmsGateway gateway) {
        this.jdbc = jdbc;
        this.gateway = gateway;
    }

    // = @Async + @Transactional(REQUIRES_NEW) + @TransactionalEventListener (after commit)
    @ApplicationModuleListener(id = "notification.sms")
    void on(OrderPlaced event) {
        jdbc.sql("insert into sms_log (order_id, phone) values (?, ?)")
                .params(event.orderId(), event.phone()).update();
        try {
            gateway.send(event.phone(), "Rasoi Rush: order " + event.orderId() + " confirmed");
        } catch (RuntimeException e) {
            System.out.println("  [notification.sms] " + event.orderId() + " failed: " + e.getMessage());
            throw e;                                // the publication stays incomplete
        }
    }
}
