package in.rasoirush.paysetu;

import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

// Stand-in for the PaySetu UPI sandbox: the demo switches it between up and down
@RestController
public class PaySetuStub {

    public static volatile boolean up = true;
    public static final AtomicInteger requests = new AtomicInteger();

    @PostMapping("/paysetu/v1/charges")
    ResponseEntity<Map<String, String>> charge(@RequestBody Map<String, String> charge) {
        requests.incrementAndGet();
        if (!up) {
            return ResponseEntity.status(503).body(Map.of("error", "UPI switch unavailable"));
        }
        if (charge.get("vpa").startsWith("blocked")) {
            return ResponseEntity.status(402).body(Map.of("error", "payer VPA blocked"));
        }
        return ResponseEntity.ok(Map.of("status", "CAPTURED", "orderId", charge.get("orderId")));
    }
}
