package in.rasoirush.payment;

import java.math.BigDecimal;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import tools.jackson.databind.json.JsonMapper;

@RestController
class PaymentController {

    record PaymentRequest(String orderNumber, BigDecimal amount, String upiId) {}
    record Payment(String id, String orderNumber, BigDecimal amount, String status) {}
    record StoredKey(String requestHash, String status, Integer responseStatus, String responseBody) {}

    private final JdbcClient jdbc;
    private final PaySetuClient paySetu;
    private final JsonMapper mapper;
    private final AtomicInteger ids = new AtomicInteger();

    PaymentController(JdbcClient jdbc, PaySetuClient paySetu, JsonMapper mapper) {
        this.jdbc = jdbc;
        this.paySetu = paySetu;
        this.mapper = mapper;
    }

    @PostMapping("/payments")
    ResponseEntity<String> pay(@RequestHeader("X-Client-Id") String clientId,
            @RequestHeader(name = "Idempotency-Key", required = false) String keyHeader,
            @RequestBody String body) {
        if (keyHeader == null || keyHeader.isBlank()) {
            throw problem(HttpStatus.BAD_REQUEST, "idempotency-key-missing", "Idempotency-Key is missing",
                    "POST /payments requires an Idempotency-Key header");
        }
        String key = keyHeader.replaceAll("^\"|\"$", "");      // a structured-field string: "..."
        String hash = sha256(body);

        // Exactly one request can insert the row; that request does the work.
        int inserted = jdbc.sql("""
                INSERT INTO idempotency_key (client_id, key, request_hash, status)
                VALUES (:c, :k, :h, 'IN_PROGRESS') ON CONFLICT DO NOTHING""")
                .param("c", clientId).param("k", key).param("h", hash).update();
        if (inserted == 0) {
            return replay(clientId, key, hash);
        }

        PaymentRequest request = mapper.readValue(body, PaymentRequest.class);
        paySetu.charge(request.orderNumber(), request.amount());
        Payment payment = new Payment("pay-%06d".formatted(ids.incrementAndGet()), request.orderNumber(),
                request.amount(), "CAPTURED");
        String json = mapper.writeValueAsString(payment);
        jdbc.sql("INSERT INTO payment (id, order_number, amount, status) VALUES (:id, :orderNumber, :amount, :status)")
                .paramSource(payment).update();
        jdbc.sql("""
                UPDATE idempotency_key SET status = 'COMPLETED', response_status = 201, response_body = :b
                WHERE client_id = :c AND key = :k""")
                .param("b", json).param("c", clientId).param("k", key).update();
        return ResponseEntity.created(URI.create("/payments/" + payment.id()))
                .contentType(MediaType.APPLICATION_JSON).body(json);
    }

    private ResponseEntity<String> replay(String clientId, String key, String hash) {
        StoredKey stored = jdbc.sql("""
                SELECT request_hash, status, response_status, response_body FROM idempotency_key
                WHERE client_id = :c AND key = :k""")
                .param("c", clientId).param("k", key).query(StoredKey.class).single();
        if (!stored.requestHash().equals(hash)) {
            throw problem(HttpStatus.UNPROCESSABLE_CONTENT, "idempotency-key-reused", "Idempotency-Key is already used",
                    "This key was used with a different request body");
        }
        if (stored.status().equals("IN_PROGRESS")) {
            ErrorResponseException busy = problem(HttpStatus.CONFLICT, "idempotency-key-in-progress",
                    "A request is outstanding for this Idempotency-Key", "Retry after the first request completes");
            busy.getHeaders().set("Retry-After", "1");
            throw busy;
        }
        return ResponseEntity.status(stored.responseStatus())          // the same answer as the first time
                .contentType(MediaType.APPLICATION_JSON).body(stored.responseBody());
    }

    private static ErrorResponseException problem(HttpStatus status, String slug, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create("https://api.rasoirush.in/problems/" + slug));
        problem.setTitle(title);
        return new ErrorResponseException(status, problem, null);
    }

    private static String sha256(String body) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(body.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
