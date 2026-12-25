package in.rasoirush.order;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
class OrderController {

    private final FeeProperties fees;

    OrderController(FeeProperties fees) {
        this.fees = fees;
    }

    @GetMapping("/orders/{orderNumber}")
    Map<String, Object> order(@PathVariable String orderNumber) {
        return Map.of("orderNumber", orderNumber, "nightSurcharge", fees.nightSurcharge());
    }
}
