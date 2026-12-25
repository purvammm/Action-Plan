package in.rasoirush.order.saga;

import static in.rasoirush.order.saga.SagaState.*;

import in.rasoirush.participants.Inventory;
import in.rasoirush.participants.PaySetuGateway;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

// The orchestrator: owns the saga state in order-service's database and decides every next step
@Component
public class PlaceOrderSaga {

    static final Duration PAYMENT_DEADLINE = Duration.ofMinutes(10);

    private final JdbcClient jdbc;
    private final Inventory inventory;
    private final PaySetuGateway payments;
    private final Clock clock;

    PlaceOrderSaga(JdbcClient jdbc, Inventory inventory, PaySetuGateway payments, Clock clock) {
        this.jdbc = jdbc;
        this.inventory = inventory;
        this.payments = payments;
        this.clock = clock;
    }

    public record Order(String orderId, String customer, String vpa, String store, String sku, int quantity, BigDecimal total) {
    }

    public void start(Order o) {
        jdbc.sql("insert into orders (order_id, customer, total, status) values (?, ?, ?, 'PENDING')")
                .params(o.orderId(), o.customer(), o.total()).update();
        jdbc.sql("insert into saga (order_id, state, updated_at) values (?, 'STARTED', ?)").params(o.orderId(), now()).update();

        if (!inventory.reserve(o.orderId(), o.store(), o.sku(), o.quantity())) {
            move(o.orderId(), STARTED, CANCELLED, "out of stock at " + o.store());
            cancelOrder(o.orderId());
            return;
        }
        move(o.orderId(), STARTED, STOCK_RESERVED, "reserved " + o.quantity() + " x " + o.sku() + " at " + o.store());

        switch (payments.charge(o.orderId(), o.vpa(), o.total())) {
            case CAPTURED -> complete(o.orderId(), STOCK_RESERVED, "PaySetu captured \u20b9" + o.total());
            case DECLINED -> compensate(o.orderId(), STOCK_RESERVED, "PaySetu declined the payment");
            case NO_ANSWER -> {
                jdbc.sql("update saga set deadline = ? where order_id = ?")
                        .params(Timestamp.from(clock.instant().plus(PAYMENT_DEADLINE)), o.orderId()).update();
                move(o.orderId(), STOCK_RESERVED, PAYMENT_PENDING, "no answer from PaySetu: wait for the callback, deadline 10 min");
            }
        }
    }

    // PaySetu's webhook, possibly late, possibly delivered twice
    public void onPaymentCaptured(String orderId) {
        if (complete(orderId, PAYMENT_PENDING, "PaySetu callback: CAPTURED")) {
            return;
        }
        if (move(orderId, CANCELLED, REFUNDED, "PaySetu callback: CAPTURED after the saga gave up: refund")) {
            payments.refund(orderId);
            return;
        }
        log(orderId, "PaySetu callback: CAPTURED ignored, saga is already " + state(orderId));
    }

    // Runs every minute in production: sagas that waited too long are compensated
    public void sweepStuckSagas() {
        List<String> stuck = jdbc.sql("select order_id from saga where state = 'PAYMENT_PENDING' and deadline < ? order by order_id")
                .param(now()).query(String.class).list();
        for (String orderId : stuck) {
            String status = payments.status(orderId);
            if (status.equals("CAPTURED")) {
                complete(orderId, PAYMENT_PENDING, "sweeper: PaySetu says CAPTURED");
            } else {
                compensate(orderId, PAYMENT_PENDING, "sweeper: deadline passed, PaySetu says " + status);
            }
        }
    }

    private boolean complete(String orderId, SagaState from, String why) {
        if (!move(orderId, from, COMPLETED, why + "; order confirmed")) {
            return false;
        }
        jdbc.sql("update orders set status = 'CONFIRMED' where order_id = ?").param(orderId).update();
        return true;
    }

    private void compensate(String orderId, SagaState from, String why) {
        if (!move(orderId, from, COMPENSATING, why)) {
            return;
        }
        inventory.release(orderId);                                     // compensations run in reverse order
        move(orderId, COMPENSATING, CANCELLED, "stock released; order cancelled");
        cancelOrder(orderId);
    }

    private void cancelOrder(String orderId) {
        jdbc.sql("update orders set status = 'CANCELLED' where order_id = ?").param(orderId).update();
    }

    // Every transition is a conditional update: a duplicate or stale message changes nothing
    private boolean move(String orderId, SagaState from, SagaState to, String why) {
        int moved = jdbc.sql("update saga set state = ?, updated_at = ? where order_id = ? and state = ?")
                .params(to.name(), now(), orderId, from.name()).update();
        if (moved == 1) {
            log(orderId, String.format("%-15s -> %-15s %s", from, to, why));
        }
        return moved == 1;
    }

    private String state(String orderId) {
        return jdbc.sql("select state from saga where order_id = ?").param(orderId).query(String.class).single();
    }

    private void log(String orderId, String entry) {
        jdbc.sql("insert into saga_log (order_id, at, entry) values (?, ?, ?)").params(orderId, now(), entry).update();
    }

    private Timestamp now() {
        return Timestamp.from(clock.instant());
    }
}
