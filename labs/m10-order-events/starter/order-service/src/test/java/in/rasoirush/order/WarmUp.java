package in.rasoirush.order;

import in.rasoirush.order.InventoryClient.ReservationRequest;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.TestComponent;

/**
 * One throw-away call before the tests. The first request in a fresh JVM loads the HTTP client, Jackson
 * and the connection, and can take longer than the 250 ms read timeout on its own: the same reason a
 * service warms up before it reports ready.
 */
@TestComponent
class WarmUp implements ApplicationRunner {

    private final InventoryClient inventory;

    WarmUp(InventoryClient inventory) {
        this.inventory = inventory;
    }

    @Override
    public void run(ApplicationArguments args) {
        for (int i = 0; i < 2; i++) {
            try {
                inventory.reserve(new ReservationRequest("RR-PNQ-2027-000001", "PNQ-BANER", "RR-SKU-0042", 1), "warm-up");
            } catch (RuntimeException expected) {
                // no stub yet: WireMock answers 404, or the cold call times out; either way the client is warm
            }
        }
    }
}
