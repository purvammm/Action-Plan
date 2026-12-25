package in.rasoirush.order;

import java.net.URI;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    record PlaceOrder(String customer, String sku, int quantity) {}
    record Order(String orderNumber, String customer, String sku, int quantity) {}

    private final AtomicLong sequence = new AtomicLong(122);
    private final List<Order> orders = new CopyOnWriteArrayList<>();

    // POST asks the server to create something new: every request creates another order.
    @PostMapping("/orders")
    ResponseEntity<Order> place(@RequestBody PlaceOrder request) {
        String number = "RR-PNQ-2027-%06d".formatted(sequence.incrementAndGet());
        Order order = new Order(number, request.customer(), request.sku(), request.quantity());
        orders.add(order);
        return ResponseEntity.created(URI.create("/orders/" + number)).body(order);
    }

    @GetMapping("/orders")
    List<Order> list(@RequestParam String customer) {
        return orders.stream().filter(o -> o.customer().equals(customer)).toList();
    }
}
