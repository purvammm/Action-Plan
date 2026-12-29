package in.rasoirush.payment;

import in.rasoirush.payment.PaySetuClient.ChargeRequest;
import in.rasoirush.payment.PaySetuClient.RefundRequest;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;

// No method here is @Transactional: a PaySetu call inside a database transaction holds a pooled
// connection for the whole network call (lesson 13.3). Each statement commits on its own instead.
@Service
public class Payments {

    private static final Logger log = LoggerFactory.getLogger(Payments.class);

    public record PaymentRequest(String orderId, String vpa, BigDecimal amount) {
        String fingerprint() {
            return orderId + "|" + vpa + "|" + amount.setScale(2, RoundingMode.HALF_EVEN).toPlainString();
        }
    }

    public record Payment(String orderId, String status, BigDecimal amount, String chargeId, int attempts) {}

    public record Charged(Payment payment, boolean replayed) {}

    private record Row(String orderId, String key, String fingerprint, String vpa, BigDecimal amount, String status, String chargeId,
            int attempts) {
        Payment view() {
            return new Payment(orderId, status, amount, chargeId, attempts);
        }
    }

    private final JdbcClient jdbc;
    private final PaySetuClient paySetu;

    Payments(JdbcClient jdbc, PaySetuClient paySetu) {
        this.jdbc = jdbc;
        this.paySetu = paySetu;
    }

    public Charged charge(String key, PaymentRequest request) {
        int claimed = jdbc.sql("""
                insert into payment (order_id, idempotency_key, fingerprint, vpa, amount, status)
                values (:order, :key, :fingerprint, :vpa, :amount, 'PENDING') on conflict do nothing""")
                .param("order", request.orderId()).param("key", key).param("fingerprint", request.fingerprint())
                .param("vpa", request.vpa()).param("amount", request.amount().setScale(2, RoundingMode.HALF_EVEN))
                .update();
        Row row = find(request.orderId()).orElseThrow(() -> problem(HttpStatus.CONFLICT, "Idempotency-Key " + key + " belongs to another order"));
        if (claimed == 0) {
            if (!row.key().equals(key)) {
                // One payment per order, whatever key a buggy caller sends: this is what stops a double charge.
                throw problem(HttpStatus.CONFLICT, "Order " + row.orderId() + " already has a payment under another Idempotency-Key");
            }
            if (!row.fingerprint().equals(request.fingerprint())) {
                throw problem(HttpStatus.UNPROCESSABLE_CONTENT, "Idempotency-Key " + key + " was used with a different request");
            }
            if (!row.status().equals("PENDING")) {
                return new Charged(row.view(), true);
            }
        }
        return new Charged(askPaySetu(row), claimed == 0);
    }

    public Optional<Payment> payment(String orderId) {
        return find(orderId).map(Row::view);
    }

    // The saga's compensation. A PENDING payment is asked about again first: refunding needs a known outcome.
    public Payment refund(String orderId) {
        Row row = find(orderId).orElseThrow(() -> problem(HttpStatus.NOT_FOUND, "No payment for " + orderId));
        if (row.status().equals("PENDING")) {
            askPaySetu(row);
            row = find(orderId).orElseThrow();
        }
        switch (row.status()) {
            case "CAPTURED" -> {
                paySetu.refund("refund-" + orderId, new RefundRequest(row.chargeId(), row.amount()));
                jdbc.sql("update payment set status = 'REFUNDED', updated_at = now() where order_id = :order and status = 'CAPTURED'")
                        .param("order", orderId).update();
                log.info("refunded \u20b9{} for {}", row.amount(), orderId);
            }
            case "PENDING" -> throw problem(HttpStatus.SERVICE_UNAVAILABLE, "PaySetu has not answered for " + orderId + "; retry the refund");
            default -> log.info("nothing to refund for {}: payment is {}", orderId, row.status());
        }
        return find(orderId).orElseThrow().view();
    }

    private Payment askPaySetu(Row row) {
        jdbc.sql("update payment set attempts = attempts + 1, updated_at = now() where order_id = :order")
                .param("order", row.orderId()).update();
        try {
            var charge = paySetu.charge(row.key(), new ChargeRequest(row.orderId(), row.vpa(), row.amount()));
            jdbc.sql("update payment set status = 'CAPTURED', charge_id = :charge, updated_at = now() where order_id = :order and status = 'PENDING'")
                    .param("charge", charge.chargeId()).param("order", row.orderId()).update();
            log.info("charged \u20b9{} for {} (PaySetu {})", row.amount(), row.orderId(), charge.chargeId());
        } catch (HttpClientErrorException e) {
            if (e.getStatusCode().value() != 402) {
                throw e;
            }
            jdbc.sql("update payment set status = 'DECLINED', updated_at = now() where order_id = :order and status = 'PENDING'")
                    .param("order", row.orderId()).update();
            log.info("PaySetu declined the payment for {}", row.orderId());
        } catch (ResourceAccessException | HttpServerErrorException e) {
            // Timed out or failed: PaySetu may still capture. The next call with the same key finds out.
            log.warn("no answer from PaySetu for {} ({}): the payment stays PENDING", row.orderId(), e.getMessage());
        }
        return find(row.orderId()).orElseThrow().view();
    }

    private Optional<Row> find(String orderId) {
        return jdbc.sql("""
                select order_id, idempotency_key, fingerprint, vpa, amount, status, charge_id, attempts
                from payment where order_id = :order""")
                .param("order", orderId)
                .query((rs, n) -> new Row(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getBigDecimal(5),
                        rs.getString(6), rs.getString(7), rs.getInt(8)))
                .optional();
    }

    private static ErrorResponseException problem(HttpStatus status, String detail) {
        return new ErrorResponseException(status, ProblemDetail.forStatusAndDetail(status, detail), null);
    }
}
