package in.rasoirush.order;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.order.OrderService.StatusView;

@RestController
@RequestMapping("/orders")
class OrderController {

    /** The client sends back the version it read with GET, so a stale edit can be refused. */
    record StatusChange(Order.Status status, long version) {
    }

    private final OrderQueries queries;
    private final OrderService service;

    OrderController(OrderQueries queries, OrderService service) {
        this.queries = queries;
        this.service = service;
    }

    @GetMapping
    List<OrderSummary> latest(@RequestParam(defaultValue = "50") int limit) {
        return queries.latest(Math.clamp(limit, 1, 100));
    }

    @GetMapping("/{orderNumber}")
    OrderDetail detail(@PathVariable String orderNumber) {
        return queries.detail(orderNumber);
    }

    @PatchMapping("/{orderNumber}")
    StatusView changeStatus(@PathVariable String orderNumber, @RequestBody StatusChange change) {
        return service.changeStatus(orderNumber, change.status(), change.version());
    }
}
