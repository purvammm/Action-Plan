package in.rasoirush.order;

import static in.rasoirush.order.SagaState.*;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import in.rasoirush.order.PaymentClient.ChargeRequest;
import in.rasoirush.order.PaymentClient.Payment;
import in.rasoirush.outbox.Inbox;
import in.rasoirush.outbox.Outbox;
import in.rasoirush.outbox.TraceContexts;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import tools.jackson.databind.json.JsonMapper;

/**
 * The orchestrator (lesson 11.6). It owns one saga row per order in order-service's database and decides
 * every next step. Every transition is a conditional update, so a duplicate or stale message moves nothing.
 * Commands to inventory travel as events through the outbox; payment is a call with an idempotency key.
 */
@Component
public class PlaceOrderSaga {

    private static final Logger log = LoggerFactory.getLogger(PlaceOrderSaga.class);
    private static final String CONSUMER = "order-service";

    record OrderPlaced(String orderId, String customer, String vpa, String store, String sku, int quantity, BigDecimal total) {}

    record OrderRef(String orderId, String reason) {}

    record Order(String orderId, String vpa, BigDecimal total) {}

    private final JdbcClient jdbc;
    private final TransactionTemplate tx;
    private final Outbox outbox;
    private final Inbox inbox;
    private final PaymentClient payments;
    private final TraceContexts traces;
    private final JsonMapper json;
    private final Duration paymentDeadline;

    PlaceOrderSaga(JdbcClient jdbc, TransactionTemplate tx, Outbox outbox, Inbox inbox, PaymentClient payments,
            TraceContexts traces, JsonMapper json, @Value("${rr.saga.payment-deadline:10m}") Duration paymentDeadline) {
        this.jdbc = jdbc;
        this.tx = tx;
        this.outbox = outbox;
        this.inbox = inbox;
        this.payments = payments;
        this.traces = traces;
        this.json = json;
        this.paymentDeadline = paymentDeadline;
    }

    /** T1: the order, its saga and OrderPlaced commit together; inventory-service reserves the stock. */
    public void start(PlaceOrderRequest o) {
        BigDecimal total = Prices.total(o.sku(), o.quantity());
        tx.executeWithoutResult(status -> {
            jdbc.sql("""
                    insert into orders (order_id, customer, vpa, store, sku, quantity, total, status)
                    values (:id, :customer, :vpa, :store, :sku, :qty, :total, 'PENDING')""")
                    .param("id", o.orderId()).param("customer", o.customer()).param("vpa", o.vpa()).param("store", o.store())
                    .param("sku", o.sku()).param("qty", o.quantity()).param("total", total).update();
            jdbc.sql("insert into saga (order_id, state, traceparent) values (?, 'STARTED', ?)")
                    .params(o.orderId(), traces.current()).update();
            outbox.add("order-events", o.orderId(), "OrderPlaced", json.writeValueAsString(
                    new OrderPlaced(o.orderId(), o.customer(), o.vpa(), o.store(), o.sku(), o.quantity(), total)));
        });
    }

    /** inventory-service reserved the stock: now take the payment, the saga's pivot. */
    public void stockReserved(UUID eventId, String orderId) {
        if (Boolean.TRUE.equals(tx.execute(status -> inbox.firstTime(CONSUMER, eventId)
                && move(orderId, STARTED, STOCK_RESERVED, "stock reserved")))) {
            charge(orderId);
        }
    }

    public void stockReservationFailed(UUID eventId, String orderId) {
        tx.executeWithoutResult(status -> {
            if (inbox.firstTime(CONSUMER, eventId) && move(orderId, STARTED, CANCELLED, "out of stock")) {
                finish(orderId, "CANCELLED", "OrderCancelled", "out of stock");
            }
        });
    }

    void charge(String orderId) {
        Order order = jdbc.sql("select order_id, vpa, total from orders where order_id = ?").param(orderId)
                .query((rs, n) -> new Order(rs.getString(1), rs.getString(2), rs.getBigDecimal(3))).single();
        String outcome;
        try {
            Payment payment = payments.charge(new ChargeRequest(orderId, order.vpa(), order.total()), key("charge", orderId));
            outcome = payment.status();
        } catch (HttpServerErrorException.ServiceUnavailable e) {
            outcome = "UNAVAILABLE";
        } catch (ResourceAccessException e) {
            outcome = "PENDING";                                         // no answer: unknown, ask again later
        }
        String result = outcome;
        tx.executeWithoutResult(status -> {
            switch (result) {
                case "CAPTURED" -> complete(orderId, STOCK_RESERVED, "PaySetu captured the payment");
                case "DECLINED", "UNAVAILABLE" -> compensate(orderId, STOCK_RESERVED, "payment " + result.toLowerCase());
                default -> {
                    if (move(orderId, STOCK_RESERVED, PAYMENT_PENDING, "no final answer from PaySetu, deadline " + paymentDeadline)) {
                        jdbc.sql("update saga set deadline = ? where order_id = ?")
                                .params(Timestamp.from(Instant.now().plus(paymentDeadline)), orderId).update();
                    }
                }
            }
        });
    }

    /** PaySetu's late answer, through payment-service's PaymentCaptured event. */
    public void paymentCaptured(UUID eventId, String orderId) {
        boolean refund = Boolean.TRUE.equals(tx.execute(status -> {
            if (!inbox.firstTime(CONSUMER, eventId) || complete(orderId, PAYMENT_PENDING, "PaymentCaptured after a pending payment")) {
                return false;
            }
            // STEP 4: a capture that arrives after the saga gave up (CANCELLED) must be refunded: move
            // CANCELLED -> REFUNDING and return true, so refund(orderId) runs after this transaction commits.
            return false;
        }));
        if (refund) {
            refund(orderId);
        }
    }

    void refund(String orderId) {
        payments.refund(orderId, key("refund", orderId));
        tx.executeWithoutResult(status -> move(orderId, REFUNDING, REFUNDED, "refunded through PaySetu"));
    }

    /** The sweeper: sagas that waited too long, or stopped between two steps, are finished here. */
    void sweep() {
        for (String orderId : due("PAYMENT_PENDING", "deadline < now()")) {
            continuing(orderId, "saga sweeper", () -> {
                Payment payment = payments.status(orderId);
                tx.executeWithoutResult(status -> {
                    if ("CAPTURED".equals(payment.status())) {
                        complete(orderId, PAYMENT_PENDING, "sweeper: PaySetu says CAPTURED");
                    } else {
                        compensate(orderId, PAYMENT_PENDING, "sweeper: deadline passed, PaySetu says " + payment.status());
                    }
                });
            });
        }
        for (String orderId : due("STOCK_RESERVED", "updated_at < now() - interval '30 seconds'")) {
            continuing(orderId, "saga sweeper", () -> charge(orderId));            // the same key: safe to repeat
        }
        for (String orderId : due("REFUNDING", "updated_at < now() - interval '5 seconds'")) {
            continuing(orderId, "saga sweeper", () -> refund(orderId));
        }
    }

    // Each saga continues the trace of the request that started it, so the sweeper's work joins that trace.
    private void continuing(String orderId, String name, Runnable work) {
        String traceparent = jdbc.sql("select traceparent from saga where order_id = ?").param(orderId).query(String.class).single();
        var span = traces.continueTrace(traceparent, name);
        try (var scope = traces.inScope(span)) {
            work.run();
        } catch (RuntimeException e) {
            log.info("sweeper could not finish {} yet: {}", orderId, e.getMessage());
        } finally {
            span.end();
        }
    }

    private List<String> due(String state, String condition) {
        return jdbc.sql("select order_id from saga where state = ? and " + condition + " order by order_id limit 100")
                .param(state).query(String.class).list();
    }

    private boolean complete(String orderId, SagaState from, String why) {
        if (!move(orderId, from, COMPLETED, why)) {
            return false;
        }
        finish(orderId, "CONFIRMED", "OrderConfirmed", why);
        return true;
    }

    // STEP 4: compensate. Move from -> COMPENSATING, then finish(orderId, "CANCELLED", "OrderCancelled", why):
    // OrderCancelled, through the outbox, makes inventory-service release the stock. Then COMPENSATING -> CANCELLED.
    // Today the order is only marked cancelled, and its stock stays reserved for ever.
    private void compensate(String orderId, SagaState from, String why) {
        if (move(orderId, from, CANCELLED, why)) {
            jdbc.sql("update orders set status = 'CANCELLED' where order_id = ?").param(orderId).update();
        }
    }

    private void finish(String orderId, String orderStatus, String eventType, String why) {
        jdbc.sql("update orders set status = ? where order_id = ?").params(orderStatus, orderId).update();
        outbox.add("order-events", orderId, eventType, json.writeValueAsString(new OrderRef(orderId, why)));
    }

    // Every transition is a conditional update: a duplicate or stale message changes nothing.
    private boolean move(String orderId, SagaState from, SagaState to, String why) {
        int moved = jdbc.sql("update saga set state = ?, updated_at = now() where order_id = ? and state = ?")
                .params(to.name(), orderId, from.name()).update();
        if (moved == 1) {
            jdbc.sql("insert into saga_log (order_id, from_state, to_state, why) values (?, ?, ?, ?)")
                    .params(orderId, from.name(), to.name(), why).update();
        }
        return moved == 1;
    }

    /** One key per logical operation: every retry of "charge order X" sends the same key. */
    static String key(String operation, String orderId) {
        return UUID.nameUUIDFromBytes((operation + ":" + orderId).getBytes(StandardCharsets.UTF_8)).toString();
    }
}
