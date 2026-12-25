package in.rasoirush.paysetu;

import java.math.BigDecimal;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

// Stand-in for PaySetu. During the incident its UPI switch took 1.5 s for the first charge.
@RestController
public class PaySetuStub {

    public static final Map<String, BigDecimal> debited = new ConcurrentHashMap<>();   // per order
    public static final AtomicInteger charges = new AtomicInteger();
    public static volatile boolean slowFirstCall = true;
    private final Map<String, String> byKey = new ConcurrentHashMap<>();

    @PostMapping("/paysetu/v1/charges")
    Map<String, String> charge(@RequestHeader(value = "Idempotency-Key", required = false) String key,
            @RequestBody Map<String, Object> request) throws InterruptedException {
        if (key != null && byKey.containsKey(key)) {
            return Map.of("chargeId", byKey.get(key));                       // PaySetu deduplicates too
        }
        if (slowFirstCall) {
            slowFirstCall = false;
            Thread.sleep(1500);
        }
        String chargeId = "PSU-" + charges.incrementAndGet();
        debited.merge(request.get("orderId").toString(), new BigDecimal(request.get("amount").toString()), BigDecimal::add);
        if (key != null) {
            byKey.put(key, chargeId);
        }
        return Map.of("chargeId", chargeId);
    }
}
