package in.rasoirush.order;

import java.util.List;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import tools.jackson.databind.ObjectMapper;

// As shipped in launch week. Every request is authenticated, yet three checks are missing.
@RestController
@RequestMapping("/orders")
@ConditionalOnProperty(name = "rr.release", havingValue = "launch-week")
class LaunchWeekOrderController {

    private final OrderStore store;
    private final ObjectMapper mapper;

    LaunchWeekOrderController(OrderStore store, ObjectMapper mapper) {
        this.store = store;
        this.mapper = mapper;
    }

    @GetMapping
    List<OrderEntity> list(@RequestParam String customer,                  // trusts the caller's choice
                           @RequestParam(defaultValue = "20") int size) {  // no upper bound
        return store.byCustomer(customer, size);
    }

    @GetMapping("/{orderNumber}")
    ResponseEntity<OrderEntity> get(@PathVariable String orderNumber) {     // no owner check
        return ResponseEntity.of(store.find(orderNumber));                  // returns the entity as is
    }

    @PatchMapping("/{orderNumber}")
    ResponseEntity<OrderEntity> patch(@PathVariable String orderNumber, @RequestBody String json) {
        return store.find(orderNumber)
                .map(order -> ResponseEntity.ok(mapper.readerForUpdating(order).<OrderEntity>readValue(json)))
                .orElse(ResponseEntity.notFound().build());                 // binds every field it finds
    }
}
