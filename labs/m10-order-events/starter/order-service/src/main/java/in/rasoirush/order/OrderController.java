package in.rasoirush.order;

import java.net.URI;

import in.rasoirush.order.OrderService.PlacedOrder;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private final OrderService orders;

    OrderController(OrderService orders) {
        this.orders = orders;
    }

    @PostMapping("/orders")
    ResponseEntity<PlacedOrder> place(@Valid @RequestBody PlaceOrderRequest request) {
        PlacedOrder placed = orders.place(request);
        return ResponseEntity.created(URI.create("/orders/" + placed.orderId())).body(placed);
    }
}
