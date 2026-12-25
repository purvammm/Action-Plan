package in.rasoirush.participants;

import java.math.BigDecimal;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

// payment-service talking to PaySetu. Scripted answers per payer VPA, as in PaySetu's sandbox.
@Component
public class PaySetuGateway {

    public enum Result { CAPTURED, DECLINED, NO_ANSWER }

    private final JdbcClient jdbc;
    private final Map<String, String> paySetuSide = new ConcurrentHashMap<>();   // what PaySetu itself knows

    PaySetuGateway(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Result charge(String orderId, String vpa, BigDecimal amount) {
        switch (vpa) {
            case "blocked.payer@upi" -> {
                return Result.DECLINED;
            }
            case "meera@upi" -> {                                // the UPI switch is slow: no answer in 30 s
                paySetuSide.put(orderId, "PENDING");
                return Result.NO_ANSWER;
            }
            default -> {
                jdbc.sql("insert into payment (order_id, amount, status) values (?, ?, 'CAPTURED')").params(orderId, amount).update();
                paySetuSide.put(orderId, "CAPTURED");
                return Result.CAPTURED;
            }
        }
    }

    public String status(String orderId) {
        return paySetuSide.getOrDefault(orderId, "UNKNOWN");
    }

    // PaySetu captures late; its signed webhook then reaches payment-service
    public void captureLate(String orderId, BigDecimal amount) {
        paySetuSide.put(orderId, "CAPTURED");
        jdbc.sql("insert into payment (order_id, amount, status) values (?, ?, 'CAPTURED')").params(orderId, amount).update();
    }

    // The compensation for a capture: a refund with the order ID as PaySetu's idempotency key
    public void refund(String orderId) {
        jdbc.sql("update payment set status = 'REFUNDED' where order_id = ? and status = 'CAPTURED'").param(orderId).update();
        paySetuSide.put(orderId, "REFUNDED");
    }
}
