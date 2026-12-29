package in.rasoirush.order;

import java.net.URI;

import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.order.domain.Checkout.UnknownOrderException;
import in.rasoirush.order.domain.CheckoutService;
import in.rasoirush.order.domain.Order;
import in.rasoirush.order.domain.Ports.Orders;

@RestController
@RequestMapping("/orders")
class OrderController {

    private final CheckoutService checkout;
    private final Orders orders;

    OrderController(CheckoutService checkout, Orders orders) {
        this.checkout = checkout;
        this.orders = orders;
    }

    @PostMapping
    ResponseEntity<OrderView> place(@Valid @RequestBody PlaceOrderRequest request) {
        Order order = checkout.placeOrder(request.toCart());
        return ResponseEntity.created(URI.create("/orders/" + order.orderNumber())).body(OrderView.from(order));
    }

    @GetMapping("/{orderNumber}")
    OrderView one(@PathVariable String orderNumber) {
        return orders.find(orderNumber).map(OrderView::from).orElseThrow(() -> new UnknownOrderException(orderNumber));
    }
}
