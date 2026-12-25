package in.rasoirush.order;

import java.security.Principal;
import java.util.List;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// After the incident: the caller's identity decides which orders exist for them.
@RestController
@RequestMapping("/orders")
@ConditionalOnProperty(name = "rr.release", havingValue = "patched")
class PatchedOrderController {

    record OrderView(String orderNumber, String storeCode, long totalPaise, String status, String deliveryNote) {
        static OrderView of(OrderEntity o) {
            return new OrderView(o.getOrderNumber(), o.getStoreCode(), o.getTotalPaise(), o.getStatus(), o.getDeliveryNote());
        }
    }

    record DeliveryNoteChange(@Size(max = 200) String deliveryNote) {}

    private final OrderStore store;

    PatchedOrderController(OrderStore store) {
        this.store = store;
    }

    @GetMapping
    List<OrderView> list(Principal me, @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return store.byCustomer(me.getName(), size).stream().map(OrderView::of).toList();
    }

    @GetMapping("/{orderNumber}")
    ResponseEntity<OrderView> get(@PathVariable String orderNumber, Principal me) {
        return ResponseEntity.of(store.find(orderNumber)
                .filter(o -> o.getCustomer().equals(me.getName()))   // not yours: 404, not 403
                .map(OrderView::of));
    }

    @PatchMapping("/{orderNumber}")
    ResponseEntity<OrderView> patch(@PathVariable String orderNumber, Principal me,
                                    @RequestBody @jakarta.validation.Valid DeliveryNoteChange change) {
        return ResponseEntity.of(store.find(orderNumber)
                .filter(o -> o.getCustomer().equals(me.getName()))
                .map(o -> {
                    o.setDeliveryNote(change.deliveryNote());          // the only field a customer may change
                    return OrderView.of(o);
                }));
    }
}
