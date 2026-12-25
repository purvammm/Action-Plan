package in.rasoirush.order;

import java.lang.reflect.Proxy;
import java.util.Arrays;

import in.rasoirush.order.InventoryClient.ReservationRequest;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.ApplicationContext;
import org.springframework.stereotype.Component;

@Component
class HttpInterfaceProbes implements ApplicationRunner {

    private final InventoryClient inventory;
    private final ApplicationContext context;

    HttpInterfaceProbes(InventoryClient inventory, ApplicationContext context) {
        this.inventory = inventory;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        System.out.println("bean: " + Arrays.toString(context.getBeanNamesForType(InventoryClient.class))
                + ", JDK proxy: " + Proxy.isProxyClass(inventory.getClass()));

        System.out.println("1. stock(PNQ-BANER, RR-SKU-0042)");
        System.out.println("   -> " + inventory.stock("PNQ-BANER", "RR-SKU-0042"));

        System.out.println("2. stockV2(...), method declares version = \"2\"");
        System.out.println("   -> " + inventory.stockV2("PNQ-BANER", "RR-SKU-0042"));

        System.out.println("3. findStock(PNQ-BANER, RR-SKU-9999) returns Optional");
        System.out.println("   -> " + inventory.findStock("PNQ-BANER", "RR-SKU-9999"));

        System.out.println("4. stock(PNQ-BANER, RR-SKU-9999) returns a plain body");
        System.out.println("   -> " + inventory.stock("PNQ-BANER", "RR-SKU-9999"));

        System.out.println("5. reserve(2 packs) with an Idempotency-Key");
        var created = inventory.reserve(new ReservationRequest("RR-PNQ-2027-000123", "PNQ-BANER", "RR-SKU-0042", 2),
                "8e03978e-40d5-43e8-bc93-6894a57f9324");
        System.out.println("   -> " + created.getStatusCode() + " Location=" + created.getHeaders().getLocation()
                + " " + created.getBody());

        System.out.println("6. reserve(50 packs)");
        try {
            inventory.reserve(new ReservationRequest("RR-PNQ-2027-000124", "PNQ-BANER", "RR-SKU-0042", 50),
                    "0b6f6f3e-5d0e-4a4c-9f7e-2f1f8c2d9a11");
        } catch (OutOfStockException e) {
            System.out.println("   -> OutOfStockException: " + e.getMessage() + " (available=" + e.available() + ")");
        }

        System.out.println("7. stock(HYD-GACHI, RR-SKU-0042): that store takes 3 s, the group read timeout is 2 s");
        long start = System.nanoTime();
        try {
            inventory.stock("HYD-GACHI", "RR-SKU-0042");
        } catch (RuntimeException e) {
            System.out.printf("   -> %s after %.1f s%n", e.getClass().getSimpleName(), (System.nanoTime() - start) / 1e9);
        }
    }
}
