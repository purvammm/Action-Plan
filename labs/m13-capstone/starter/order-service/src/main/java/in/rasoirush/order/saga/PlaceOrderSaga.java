package in.rasoirush.order.saga;

import static in.rasoirush.order.saga.SagaState.CANCELLED;
import static in.rasoirush.order.saga.SagaState.COMPENSATING;
import static in.rasoirush.order.saga.SagaState.COMPLETED;
import static in.rasoirush.order.saga.SagaState.PAYMENT_PENDING;
import static in.rasoirush.order.saga.SagaState.REFUNDED;
import static in.rasoirush.order.saga.SagaState.STOCK_RESERVED;

import in.rasoirush.order.Orders;
import in.rasoirush.order.Orders.Order;
import in.rasoirush.order.clients.Clients.CatalogueClient;
import in.rasoirush.order.clients.Clients.InventoryClient;
import in.rasoirush.order.clients.Clients.InventoryClient.ReservationRequest;
import in.rasoirush.order.clients.Clients.PaymentClient;
import in.rasoirush.order.clients.Clients.PaymentClient.PaymentRequest;
import in.rasoirush.order.outbox.Outbox;
import io.micrometer.core.instrument.MeterRegistry;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ThreadLocalRandom;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;

// The orchestrator. Every remote call happens outside a database transaction; every state change is a
// conditional update (state = expected), so a duplicate driver or a stale retry changes nothing.
@Component
public class PlaceOrderSaga {

    private static final Logger log = LoggerFactory.getLogger(PlaceOrderSaga.class);

    record Saga(String orderId, SagaState state, int attempts, Instant deadline) {}

    private final JdbcClient jdbc;
    private final TransactionTemplate transactions;
    private final Orders orders;
    private final Outbox outbox;
    private final CatalogueClient catalogue;
    private final InventoryClient inventory;
    private final PaymentClient payments;
    private final MeterRegistry meters;
    private final Clock clock;
    private final Duration lease;

    PlaceOrderSaga(JdbcClient jdbc, TransactionTemplate transactions, Orders orders, Outbox outbox, CatalogueClient catalogue,
            InventoryClient inventory, PaymentClient payments, MeterRegistry meters, Clock clock,
            @Value("${rr.saga.lease:10s}") Duration lease) {
        this.jdbc = jdbc;
        this.transactions = transactions;
        this.orders = orders;
        this.outbox = outbox;
        this.catalogue = catalogue;
        this.inventory = inventory;
        this.payments = payments;
        this.meters = meters;
        this.clock = clock;
        this.lease = lease;
    }

    // Runs steps until the saga finishes or has to wait; SagaRetrier calls it again for waiting sagas.
    public void drive(String orderId) {
        for (int step = 0; step < 6; step++) {
            Saga saga = load(orderId);
            boolean moved = switch (saga.state()) {
                case STARTED -> reserveStock(saga);
                case STOCK_RESERVED, PAYMENT_PENDING -> collectPayment(saga);
                case COMPENSATING -> compensate(saga);
                case COMPLETED, CANCELLED, REFUNDED -> false;
            };
            if (!moved) {
                return;
            }
        }
    }

    private boolean reserveStock(Saga saga) {
        if (pastDeadline(saga)) {
            return startCompensating(saga, "not completed within the deadline");
        }
        Order order = orders.find(saga.orderId()).orElseThrow();
        try {
            if (order.total() == null) {
                order = orders.price(order.orderId(), catalogue.product(order.sku()).price());
            }
            inventory.reserve(order.storeCode(), new ReservationRequest(order.orderId(), order.sku(), order.quantity()));
            return move(saga, STOCK_RESERVED);
        } catch (HttpClientErrorException.Conflict e) {
            return finish(saga, CANCELLED, "out of stock");
        } catch (HttpClientErrorException.NotFound e) {
            return finish(saga, CANCELLED, "unknown product " + order.sku() + " at " + order.storeCode());
        } catch (RestClientException e) {
            return later(saga, "catalogue or inventory", e);
        }
    }

    private boolean collectPayment(Saga saga) {
        Order order = orders.find(saga.orderId()).orElseThrow();
        try {
            // The order ID is the Idempotency-Key: every retry is the same charge at payment-service and at PaySetu.
            var response = payments.pay(order.orderId(), new PaymentRequest(order.orderId(), order.vpa(), order.total()));
            if (response.getStatusCode().value() == 202) {
                if (pastDeadline(saga)) {
                    return startCompensating(saga, "PaySetu did not answer before the deadline");
                }
                if (saga.state() == STOCK_RESERVED) {
                    move(saga, PAYMENT_PENDING);
                    saga = load(saga.orderId());
                }
                return later(saga, "PaySetu", null);
            }
            return finish(saga, COMPLETED, null);
        } catch (HttpClientErrorException e) {
            if (e.getStatusCode().value() == 402) {
                return startCompensating(saga, "payment declined");
            }
            throw e;
        } catch (RestClientException e) {
            if (pastDeadline(saga)) {
                return startCompensating(saga, "payment-service unavailable until the deadline");
            }
            return later(saga, "payment-service", e);
        }
    }

    // Compensations run in reverse order: give the stock back, then the money if PaySetu captured it.
    private boolean compensate(Saga saga) {
        Order order = orders.find(saga.orderId()).orElseThrow();
        try {
            try {
                inventory.release(order.storeCode(), order.orderId());
            } catch (HttpClientErrorException.NotFound e) {
                log.debug("nothing reserved for {}", order.orderId());
            }
            String payment = "NONE";
            try {
                payment = payments.refund(order.orderId()).status();
            } catch (HttpClientErrorException.NotFound e) {
                log.debug("no payment for {}", order.orderId());
            }
            return finish(saga, payment.equals("REFUNDED") ? REFUNDED : CANCELLED, order.reason());
        } catch (RestClientException e) {
            return later(saga, "compensation", e);
        }
    }

    private Saga load(String orderId) {
        return jdbc.sql("select order_id, state, attempts, deadline from saga where order_id = :id").param("id", orderId)
                .query((rs, n) -> new Saga(rs.getString(1), SagaState.valueOf(rs.getString(2)), rs.getInt(3),
                        rs.getTimestamp(4).toInstant()))
                .single();
    }

    private boolean pastDeadline(Saga saga) {
        return clock.instant().isAfter(saga.deadline());
    }

    private boolean move(Saga saga, SagaState to) {
        int moved = jdbc.sql("""
                update saga set state = :to, next_attempt_at = :lease, updated_at = now()
                where order_id = :id and state = :from""")
                .param("to", to.name()).param("lease", Timestamp.from(clock.instant().plus(lease)))
                .param("id", saga.orderId()).param("from", saga.state().name())
                .update();
        if (moved == 1) {
            log.info("saga {}: {} -> {}", saga.orderId(), saga.state(), to);
        }
        return moved == 1;
    }

    private boolean startCompensating(Saga saga, String reason) {
        Boolean moved = transactions.execute(status -> {
            jdbc.sql("update orders set reason = :reason, updated_at = now() where order_id = :id")
                    .param("reason", reason).param("id", saga.orderId()).update();
            return move(saga, COMPENSATING);
        });
        return Boolean.TRUE.equals(moved);
    }

    // The last transition, the order's status and its event commit together.
    private boolean finish(Saga saga, SagaState to, String reason) {
        Boolean finished = transactions.execute(status -> {
            if (!move(saga, to)) {
                return false;
            }
            String orderStatus = to == COMPLETED ? "CONFIRMED" : "CANCELLED";
            jdbc.sql("update orders set status = :status, reason = :reason, updated_at = now() where order_id = :id")
                    .param("status", orderStatus).param("reason", reason).param("id", saga.orderId()).update();
            Order order = orders.find(saga.orderId()).orElseThrow();
            outbox.add(to == COMPLETED ? "OrderConfirmed" : "OrderCancelled", order);
            return true;
        });
        if (Boolean.TRUE.equals(finished)) {
            meters.counter("rasoi.orders.finished", "outcome", to.name(), "city", saga.orderId().substring(3, 6)).increment();
        }
        return false;
    }

    // Wait and try again: 0.5 s, 1 s, 2 s, then every 4 s, with jitter so retries do not arrive in step.
    private boolean later(Saga saga, String waitingFor, Exception error) {
        long backoff = Math.min(500L << Math.min(saga.attempts(), 3), 4000) + ThreadLocalRandom.current().nextLong(250);
        jdbc.sql("""
                update saga set attempts = attempts + 1, next_attempt_at = :next, updated_at = now()
                where order_id = :id and state = :state""")
                .param("next", Timestamp.from(clock.instant().plusMillis(backoff))).param("id", saga.orderId())
                .param("state", saga.state().name())
                .update();
        if (error != null) {
            log.warn("saga {} waits in {} for {} ({}), retry in {} ms", saga.orderId(), saga.state(), waitingFor,
                    error.getClass().getSimpleName(), backoff);
        }
        return false;
    }
}
