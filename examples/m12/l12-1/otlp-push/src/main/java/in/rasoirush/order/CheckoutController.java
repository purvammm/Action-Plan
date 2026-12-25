package in.rasoirush.order;

import java.time.Duration;

import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
class CheckoutController {

    private final OrderMetrics metrics;
    private final MeterRegistry registry;

    CheckoutController(OrderMetrics metrics, MeterRegistry registry) {
        this.metrics = metrics;
        this.registry = registry;
    }

    /** Simulated checkout: the work takes workMs, the PaySetu call payMs. */
    @PostMapping("/checkout")
    String checkout(@RequestParam String store, @RequestParam String payment, @RequestParam long basketPaise,
                    @RequestParam long workMs, @RequestParam long payMs) throws InterruptedException {
        Timer.Sample sample = Timer.start(registry);
        Thread.sleep(workMs + payMs);
        if (payment.equals("UPI-DECLINED")) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "PaySetu declined the collect request");
        }
        metrics.orderPlaced(store, payment, basketPaise, Duration.ofMillis(payMs));
        sample.stop(metrics.checkoutTimer(store));
        return "placed";
    }

    @GetMapping("/orders/{orderId}/track")
    String track(@PathVariable String orderId) {
        metrics.trackingPolled(orderId);
        return orderId + " is out for delivery";
    }
}
