package in.rasoirush.payment;

import java.math.BigDecimal;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** A stand-in for the PaySetu UPI sandbox: slow, and it charges every time it is called. */
@Component
class PaySetuClient {

    private final JdbcClient jdbc;

    PaySetuClient(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void charge(String orderNumber, BigDecimal amount) {
        try {
            Thread.sleep(1000);                       // the UPI round trip
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
        jdbc.sql("INSERT INTO paysetu_charge (order_number, amount) VALUES (:o, :a)")
                .param("o", orderNumber).param("a", amount).update();
    }
}
