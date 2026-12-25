package in.rasoirush.order;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.CannotGetJdbcConnectionException;
import org.springframework.resilience.InvocationRejectedException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderHistoryController {

    private static final Logger log = LoggerFactory.getLogger(OrderHistoryController.class);

    private final OrderHistory history;

    OrderHistoryController(OrderHistory history) {
        this.history = history;
    }

    @GetMapping("/customers/{customer}/orders")
    List<OrderHistory.OrderSummary> recent(@PathVariable String customer) {
        return history.recent(customer);
    }

    /** Waited the full connection-timeout and still got no connection. */
    @ExceptionHandler(CannotGetJdbcConnectionException.class)
    ResponseEntity<String> poolTimeout(CannotGetJdbcConnectionException e) {
        log.warn("pool-timeout: {}", e.getMostSpecificCause().getMessage());
        return ResponseEntity.status(503).header("Retry-After", "1").body("pool-timeout");
    }

    /** Turned away at once because the concurrency limit was reached (load shedding). */
    @ExceptionHandler(InvocationRejectedException.class)
    ResponseEntity<String> shed(InvocationRejectedException e) {
        return ResponseEntity.status(503).header("Retry-After", "1").body("shed");
    }
}
