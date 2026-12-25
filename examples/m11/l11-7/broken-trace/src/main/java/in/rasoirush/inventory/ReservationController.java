package in.rasoirush.inventory;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

@RestController
@ConditionalOnProperty(name = "rr.service", havingValue = "inventory")
class ReservationController {

    private static final Logger log = LoggerFactory.getLogger(ReservationController.class);

    @PostMapping("/reservations")
    Map<String, String> reserve(@RequestHeader(name = "traceparent", required = false) String traceparent,
            @RequestBody Map<String, String> order) {
        log.info("reserving stock for {}, received traceparent {}", order.get("orderId"),
                traceparent == null ? "(none)" : traceparent);
        return Map.of("status", "RESERVED");
    }
}
