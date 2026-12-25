package in.rasoirush.payment;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.http.client.ClientHttpRequestFactoryBuilder;
import org.springframework.boot.http.client.HttpClientSettings;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

@RestController
class PaymentController {

    private final JdbcClient jdbc;
    private final RestClient paySetu;

    PaymentController(JdbcClient jdbc, RestClient.Builder builder, @Value("${paysetu.base-url}") String paySetuUrl) {
        this.jdbc = jdbc;
        // PaySetu is slow by contract: its own timeouts, not order-service's 1 s budget
        this.paySetu = builder.baseUrl(paySetuUrl)
                .requestFactory(ClientHttpRequestFactoryBuilder.jdk().build(
                        HttpClientSettings.defaults().withTimeouts(Duration.ofSeconds(1), Duration.ofSeconds(5))))
                .build();
    }

    // Version 1: what payment-service did before the incident
    @PostMapping("/v1/payments")
    ResponseEntity<Payment> payNaive(@RequestBody PaymentRequest request) {
        String charge = charge(request, null);
        String paymentId = save(request, charge);
        return ResponseEntity.status(HttpStatus.CREATED).body(new Payment(paymentId, charge));
    }

    record Payment(String paymentId, String charge) {
    }

    // Version 2: the client sends an Idempotency-Key; the first request with a key does the work
    @PostMapping("/v2/payments")
    ResponseEntity<String> pay(@RequestHeader("Idempotency-Key") String key, @RequestBody PaymentRequest request) {
        int claimed = jdbc.sql("""
                insert into idempotency_key (key, fingerprint, status) values (?, ?, 'IN_PROGRESS')
                on conflict (key) do nothing""").params(key, request.fingerprint()).update();   // auto-commit
        if (claimed == 0) {
            return replay(key, request);
        }
        String charge = charge(request, key);              // the same key goes on to PaySetu
        String paymentId = save(request, charge);
        String body = "{\"paymentId\":\"" + paymentId + "\",\"charge\":\"" + charge + "\"}";
        jdbc.sql("update idempotency_key set status = 'COMPLETED', response_status = 201, response_body = ? where key = ?")
                .params(body, key).update();
        return ResponseEntity.status(HttpStatus.CREATED).header("Content-Type", "application/json").body(body);
    }

    private ResponseEntity<String> replay(String key, PaymentRequest request) {
        var row = jdbc.sql("select fingerprint, status, response_status, response_body from idempotency_key where key = ?")
                .param(key).query((rs, n) -> new String[] {rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)})
                .single();
        if (!row[0].equals(request.fingerprint())) {
            return ResponseEntity.unprocessableContent().body("Idempotency-Key reused with a different request");
        }
        if (row[1].equals("IN_PROGRESS")) {
            return ResponseEntity.status(HttpStatus.CONFLICT).header("Retry-After", "1").body("request in progress");
        }
        return ResponseEntity.status(Integer.parseInt(row[2])).header("Content-Type", "application/json")
                .header("Idempotent-Replayed", "true").body(row[3]);
    }

    private String charge(PaymentRequest request, String key) {
        var call = paySetu.post().uri("/paysetu/v1/charges").body(request);
        if (key != null) {
            call = call.header("Idempotency-Key", key);
        }
        return call.retrieve().body(Map.class).get("chargeId").toString();
    }

    private String save(PaymentRequest request, String charge) {
        String paymentId = "PAY-" + UUID.randomUUID().toString().substring(0, 8);
        jdbc.sql("insert into payment (payment_id, order_id, amount, charge_id) values (?, ?, ?, ?)")
                .params(paymentId, request.orderId(), request.amount(), charge).update();
        return paymentId;
    }
}
