package in.rasoirush.payment;

import java.math.BigDecimal;
import java.util.Optional;

import in.rasoirush.outbox.Outbox;
import in.rasoirush.outbox.TraceContexts;
import io.github.resilience4j.circuitbreaker.CallNotPermittedException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.ResourceAccessException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class PaymentService {

    private static final Logger log = LoggerFactory.getLogger(PaymentService.class);

    public record Result(String orderId, String status, String chargeId) {}   // CAPTURED, DECLINED, PENDING, UNAVAILABLE, REFUNDED

    record PaymentCaptured(String orderId, BigDecimal amount, String chargeId) {}

    private final JdbcClient jdbc;
    private final PaySetuClient paySetu;
    private final Outbox outbox;
    private final TraceContexts traces;
    private final JsonMapper json;

    PaymentService(JdbcClient jdbc, PaySetuClient paySetu, Outbox outbox, TraceContexts traces, JsonMapper json) {
        this.jdbc = jdbc;
        this.paySetu = paySetu;
        this.outbox = outbox;
        this.traces = traces;
        this.json = json;
    }

    /** One charge per idempotency key: PaymentController has already claimed the key. */
    public Result charge(String orderId, String vpa, BigDecimal amount, String idempotencyKey) {
        String status;
        String chargeId = null;
        try {
            // STEP 2: pass the idempotency key on to PaySetu, so that PaySetu can tell a retry from a new payment.
            PaySetuClient.Charge charge = paySetu.charge(orderId, vpa, amount, null);
            status = charge.status();
            chargeId = charge.chargeId();
        } catch (PaymentDeclinedException e) {
            status = "DECLINED";
        } catch (PaySetuUnavailableException | CallNotPermittedException e) {
            status = "UNAVAILABLE";                                    // PaySetu did not take it: safe to cancel
        } catch (ResourceAccessException e) {
            status = "PENDING";                                        // no answer: the outcome is unknown, not a failure
            log.info("no answer from PaySetu for {} after the retries: outcome unknown", orderId);
        }
        jdbc.sql("""
                insert into payment (order_id, charge_key, vpa, amount, status, paysetu_charge_id, traceparent)
                values (:order, :key, :vpa, :amount, :status, :charge, :traceparent)
                on conflict (order_id) do update set status = excluded.status, paysetu_charge_id = excluded.paysetu_charge_id""")
                .param("order", orderId).param("key", idempotencyKey).param("vpa", vpa).param("amount", amount)
                .param("status", status).param("charge", chargeId).param("traceparent", traces.current())
                .update();
        return new Result(orderId, status, chargeId);
    }

    /** The truth from PaySetu for a payment that had no final answer yet (the saga's sweeper asks). */
    public Optional<Result> status(String orderId) {
        Optional<Result> stored = find(orderId);
        if (stored.isEmpty() || !stored.get().status().equals("PENDING")) {
            return stored;
        }
        String key = jdbc.sql("select charge_key from payment where order_id = ?").param(orderId).query(String.class).single();
        try {
            PaySetuClient.Charge charge = paySetu.status(key);
            if ("CAPTURED".equals(charge.status())) {
                captured(orderId, charge.chargeId(), false);
            }
        } catch (RuntimeException e) {
            log.info("PaySetu status for {} unknown: {}", orderId, e.getMessage());
        }
        return find(orderId);
    }

    /** The compensation for a capture: a refund with its own idempotency key (lesson 11.6). */
    public Result refund(String orderId, String idempotencyKey) {
        Result payment = find(orderId).orElse(new Result(orderId, "NONE", null));
        if (!payment.status().equals("CAPTURED")) {
            return payment;                                             // nothing captured, or refunded before
        }
        PaySetuClient.Charge refund = paySetu.refund(orderId, payment.chargeId(), idempotencyKey);
        jdbc.sql("update payment set status = 'REFUNDED', updated_at = now() where order_id = ? and status = 'CAPTURED'")
                .param(orderId).update();
        return new Result(orderId, "REFUNDED", refund.chargeId());
    }

    /** PaySetu's late answer, from its webhook; a repeated webhook changes nothing. */
    @Transactional
    public boolean captured(String orderId, String chargeId, boolean fromWebhook) {
        String traceparent = jdbc.sql("select traceparent from payment where order_id = ?").param(orderId)
                .query(String.class).optional().orElse(null);
        int moved = jdbc.sql("""
                update payment set status = 'CAPTURED', paysetu_charge_id = :charge, updated_at = now()
                where order_id = :order and status = 'PENDING'""")
                .param("charge", chargeId).param("order", orderId).update();
        if (moved == 0) {
            return false;
        }
        var span = traces.continueTrace(traceparent, fromWebhook ? "paysetu webhook" : "paysetu status");
        try (var scope = traces.inScope(span)) {
            BigDecimal amount = jdbc.sql("select amount from payment where order_id = ?").param(orderId).query(BigDecimal.class).single();
            outbox.add("payment-events", orderId, "PaymentCaptured", json.writeValueAsString(new PaymentCaptured(orderId, amount, chargeId)));
        } finally {
            span.end();
        }
        return true;
    }

    private Optional<Result> find(String orderId) {
        return jdbc.sql("select order_id, status, paysetu_charge_id from payment where order_id = ?").param(orderId)
                .query((rs, n) -> new Result(rs.getString(1), rs.getString(2), rs.getString(3))).optional();
    }
}
