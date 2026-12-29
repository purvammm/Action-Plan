package in.rasoirush.order;

import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

// Fault injection for the capstone chaos test. Off unless rr.chaos.enabled=true, and never routed by the gateway.
@Component
public class ChaosSwitch {

    private final AtomicBoolean relayCrash = new AtomicBoolean();

    public boolean relayCrashDue() {
        return relayCrash.get();
    }

    void armRelayCrash() {
        relayCrash.set(true);
    }

    @RestController
    @ConditionalOnProperty(name = "rr.chaos.enabled", havingValue = "true")
    static class ChaosController {

        private final ChaosSwitch chaos;

        ChaosController(ChaosSwitch chaos) {
            this.chaos = chaos;
        }

        // The next relay batch is published to Kafka, then the JVM halts before marking it published.
        @PostMapping("/chaos/relay-crash")
        Map<String, Object> armRelayCrash() {
            chaos.armRelayCrash();
            return Map.of("relayCrash", "armed");
        }

        @GetMapping("/chaos")
        Map<String, Object> state() {
            return Map.of("relayCrash", chaos.relayCrashDue() ? "armed" : "off");
        }
    }
}
