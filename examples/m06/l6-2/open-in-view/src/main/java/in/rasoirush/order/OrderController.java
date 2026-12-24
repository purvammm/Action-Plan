package in.rasoirush.order;

import in.rasoirush.order.OrderService.OrderView;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class OrderController {

    private final OrderService service;

    OrderController(OrderService service) { this.service = service; }

    @GetMapping("/orders/{orderNumber}")
    OrderView get(@PathVariable String orderNumber) {
        Order order = service.find(orderNumber);
        System.out.println(">>   controller: service returned, its transaction has ended");
        return OrderView.of(order);            // touches the lazy lines collection
    }

    @GetMapping("/orders/{orderNumber}/view")
    OrderView view(@PathVariable String orderNumber) {
        return service.view(orderNumber);
    }
}
