package in.rasoirush.payment;

import java.math.BigDecimal;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.json.JsonMapper;

/**
 * The payment API that the saga calls. Every POST carries an Idempotency-Key, claimed in a committed insert
 * before any work: a retry gets the stored answer, a concurrent retry 409, a different request 422 (lesson 11.5).
 */
@RestController
class PaymentController {

    record ChargeRequest(String orderId, String vpa, BigDecimal amount) {
        String fingerprint() {
            return orderId + "|" + vpa + "|" + amount.setScale(2).toPlainString();
        }
    }

    record Webhook(String orderId, String chargeId, String status) {}

    private final JdbcClient jdbc;
    private final PaymentService payments;
    private final JsonMapper json;

    PaymentController(JdbcClient jdbc, PaymentService payments, JsonMapper json) {
        this.jdbc = jdbc;
        this.payments = payments;
        this.json = json;
    }

    @PostMapping("/payments")
    ResponseEntity<String> charge(@RequestHeader("Idempotency-Key") String key, @RequestBody ChargeRequest request) {
        return once(key, request.fingerprint(), () -> payments.charge(request.orderId(), request.vpa(), request.amount(), key));
    }

    @PostMapping("/payments/{orderId}/refund")
    ResponseEntity<String> refund(@RequestHeader("Idempotency-Key") String key, @PathVariable String orderId) {
        return once(key, "refund|" + orderId, () -> payments.refund(orderId, key));
    }

    @GetMapping("/payments/{orderId}")
    ResponseEntity<PaymentService.Result> status(@PathVariable String orderId) {
        return ResponseEntity.of(payments.status(orderId));
    }

    // PaySetu's signed webhook. Simplified: the signature check of lesson 8.x is left out of this lab.
    @PostMapping("/paysetu/webhooks")
    ResponseEntity<Void> webhook(@RequestBody Webhook webhook) {
        if ("CAPTURED".equals(webhook.status())) {
            payments.captured(webhook.orderId(), webhook.chargeId(), true);
        }
        return ResponseEntity.ok().build();
    }

    private ResponseEntity<String> once(String key, String fingerprint, java.util.function.Supplier<PaymentService.Result> work) {
        int claimed = jdbc.sql("""
                insert into idempotency_key (key, fingerprint, status) values (?, ?, 'IN_PROGRESS')
                on conflict (key) do nothing""").params(key, fingerprint).update();   // auto-commit: visible at once
        if (claimed == 0) {
            var row = jdbc.sql("select fingerprint, status, response_body from idempotency_key where key = ?").param(key)
                    .query((rs, n) -> new String[] { rs.getString(1), rs.getString(2), rs.getString(3) }).single();
            if (!row[0].equals(fingerprint)) {
                return ResponseEntity.unprocessableContent().body("Idempotency-Key reused with a different request");
            }
            if (row[1].equals("IN_PROGRESS")) {
                return ResponseEntity.status(HttpStatus.CONFLICT).header("Retry-After", "1").body("request in progress");
            }
            return ResponseEntity.ok().header("Content-Type", "application/json").header("Idempotent-Replayed", "true").body(row[2]);
        }
        try {
            String body = json.writeValueAsString(work.get());
            jdbc.sql("update idempotency_key set status = 'COMPLETED', response_body = ? where key = ?").params(body, key).update();
            return ResponseEntity.ok().header("Content-Type", "application/json").body(body);
        } catch (RuntimeException e) {
            jdbc.sql("delete from idempotency_key where key = ? and status = 'IN_PROGRESS'").param(key).update();   // let a retry try again
            throw e;
        }
    }
}
