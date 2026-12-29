package in.rasoirush.notification;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// A drill aid, off unless rr.drill.crash-after-order is set. Right after the SMS for that order has
// committed, and before the listener container commits its offset, it halts the JVM. Runtime.halt runs
// no shutdown hooks, so the consumer leaves no goodbye: the same as kill -9 at the worst moment.
@Component
class CrashSwitch {

    private static final Logger log = LoggerFactory.getLogger(CrashSwitch.class);

    private final String crashAfterOrder;

    CrashSwitch(@Value("${rr.drill.crash-after-order:}") String crashAfterOrder) {
        this.crashAfterOrder = crashAfterOrder;
    }

    void maybeCrash(OrderPlaced event) {
        if (!crashAfterOrder.isEmpty() && crashAfterOrder.equals(event.orderId())) {
            log.warn("drill: halting after {} was committed, before its offset commit", event.orderId());
            Runtime.getRuntime().halt(137);
        }
    }
}
