package in.rasoirush.order;

import java.math.BigDecimal;
import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    record PlaceOrder(String orderNumber, String customer, BigDecimal total) {
    }

    private final OrderService orders;

    OrderController(OrderService orders) {
        this.orders = orders;
    }

    @PostMapping("/orders")
    ResponseEntity<OrderView> place(@RequestBody PlaceOrder body) {
        OrderView view = orders.place(body.orderNumber(), body.customer(), body.total());
        return ResponseEntity.created(URI.create("/orders/" + view.orderNumber())).body(view);
    }

    @GetMapping("/orders/{orderNumber}")
    ResponseEntity<OrderView> get(@PathVariable String orderNumber) {
        return ResponseEntity.of(orders.find(orderNumber));
    }
}
