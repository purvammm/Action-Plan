package in.rasoirush.order;

import java.net.URI;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

// RFC 9457 problem details from the error catalogue of lesson 4.4.
@RestControllerAdvice
class ApiErrors {

    private static final String TYPES = "https://api.rasoirush.in/problems/";

    @ExceptionHandler
    ProblemDetail outOfStock(OutOfStockException e) {
        ProblemDetail problem = problem(HttpStatus.CONFLICT, "insufficient-stock", "Not enough stock", e.getMessage());
        problem.setProperty("available", e.available());
        return problem;
    }

    @ExceptionHandler
    ResponseEntity<ProblemDetail> inventoryUnavailable(InventoryUnavailableException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, e.retryAfter() == null ? "5" : e.retryAfter())
                .body(problem(HttpStatus.SERVICE_UNAVAILABLE, "inventory-unavailable", "Inventory unavailable",
                        "Stock could not be reserved; try again shortly"));
    }

    @ExceptionHandler
    ResponseEntity<ProblemDetail> eventsUnavailable(OrderEventsUnavailableException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, "5")
                .body(problem(HttpStatus.SERVICE_UNAVAILABLE, "order-events-unavailable", "Order not placed",
                        "The order event could not be stored; try again shortly"));
    }

    @ExceptionHandler
    ProblemDetail unknownSku(UnknownSkuException e) {
        return problem(HttpStatus.UNPROCESSABLE_CONTENT, "unknown-sku", "Unknown product", e.getMessage());
    }

    private static ProblemDetail problem(HttpStatus status, String type, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setType(URI.create(TYPES + type));
        problem.setTitle(title);
        return problem;
    }
}
