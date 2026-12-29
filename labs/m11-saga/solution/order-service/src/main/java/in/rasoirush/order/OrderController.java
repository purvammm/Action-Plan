package in.rasoirush.order;

import java.net.URI;
import java.util.Map;

import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private final PlaceOrderSaga saga;
    private final JdbcClient jdbc;

    OrderController(PlaceOrderSaga saga, JdbcClient jdbc) {
        this.saga = saga;
        this.jdbc = jdbc;
    }

    /** 202: the order is accepted and its saga has started; GET /orders/{id} shows where it is. */
    @PostMapping("/orders")
    ResponseEntity<Map<String, String>> place(@Valid @RequestBody PlaceOrderRequest request) {
        saga.start(request);
        return ResponseEntity.accepted().location(URI.create("/orders/" + request.orderId()))
                .body(Map.of("orderId", request.orderId(), "status", "PENDING"));
    }

    @GetMapping("/orders/{orderId}")
    ResponseEntity<Map<String, Object>> show(@PathVariable String orderId) {
        return ResponseEntity.of(jdbc.sql("""
                select o.order_id, o.status, s.state, o.total from orders o join saga s using (order_id) where o.order_id = ?""")
                .param(orderId)
                .query((rs, n) -> Map.<String, Object>of("orderId", rs.getString(1), "status", rs.getString(2),
                        "saga", rs.getString(3), "total", rs.getBigDecimal(4)))
                .optional());
    }
}
