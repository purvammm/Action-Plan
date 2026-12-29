package in.rasoirush.order;

import in.rasoirush.order.Orders.Accepted;
import in.rasoirush.order.Orders.NewOrder;
import in.rasoirush.order.Orders.Order;
import in.rasoirush.order.saga.PlaceOrderSaga;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.net.URI;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.ErrorResponseException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private static final Logger log = LoggerFactory.getLogger(OrderController.class);

    record OrderView(String orderId, String status, String storeCode, String sku, int quantity, BigDecimal total, String reason) {
        static OrderView of(Order o) {
            return new OrderView(o.orderId(), o.status(), o.storeCode(), o.sku(), o.quantity(), o.total(), o.reason());
        }
    }

    private final Orders orders;
    private final PlaceOrderSaga saga;

    OrderController(Orders orders, PlaceOrderSaga saga) {
        this.orders = orders;
        this.saga = saga;
    }

    // 201: the saga finished (CONFIRMED or CANCELLED) within this request. 202: it is waiting for a
    // service or for PaySetu and will finish in the background. 200: a retry of an earlier request.
    @PostMapping("/orders")
    ResponseEntity<OrderView> place(@RequestHeader("Idempotency-Key") @Size(max = 100) String key,
            @Valid @RequestBody NewOrder request) {
        Accepted accepted = orders.accept(key, request);
        String orderId = accepted.order().orderId();
        if (!accepted.replayed()) {
            log.info("order {} accepted for customer {}: {} x {} at {}", orderId, request.customerId(), request.quantity(),
                    request.sku(), request.storeCode());
            saga.drive(orderId);
        }
        Order order = orders.find(orderId).orElseThrow();
        HttpStatus status = accepted.replayed() ? HttpStatus.OK
                : order.status().equals("PENDING") ? HttpStatus.ACCEPTED : HttpStatus.CREATED;
        var response = ResponseEntity.status(status).location(URI.create("/orders/" + orderId));
        if (accepted.replayed()) {
            response.header("Idempotent-Replayed", "true");
        }
        return response.body(OrderView.of(order));
    }

    @GetMapping("/orders/{orderId}")
    OrderView order(@PathVariable String orderId) {
        return orders.find(orderId).map(OrderView::of).orElseThrow(() -> new ErrorResponseException(HttpStatus.NOT_FOUND,
                ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "No order " + orderId), null));
    }
}
