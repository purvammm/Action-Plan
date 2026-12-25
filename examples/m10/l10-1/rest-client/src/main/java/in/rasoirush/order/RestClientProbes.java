package in.rasoirush.order;

import in.rasoirush.order.InventoryClient.ReservationRequest;
import org.slf4j.MDC;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientResponseException;

@Component
class RestClientProbes implements ApplicationRunner {

    private final InventoryClient inventory;

    RestClientProbes(InventoryClient inventory) {
        this.inventory = inventory;
    }

    @Override
    public void run(ApplicationArguments args) {
        MDC.put("correlationId", "c-000123");

        System.out.println("1. retrieve().body(StockLevel.class)");
        System.out.println("   -> " + inventory.stock("PNQ-BANER", "RR-SKU-0042"));

        System.out.println("2. retrieve().toEntity(StockLevel.class)");
        var entity = inventory.stockEntity("PNQ-BANER", "RR-SKU-0042");
        System.out.println("   -> " + entity.getStatusCode() + ", Cache-Control: "
                + entity.getHeaders().getFirst(HttpHeaders.CACHE_CONTROL) + ", available=" + entity.getBody().available());

        System.out.println("3. retrieve() on a 404, default handling");
        try {
            inventory.stock("PNQ-BANER", "RR-SKU-9999");
        } catch (RestClientResponseException e) {
            ProblemDetail problem = e.getResponseBodyAs(ProblemDetail.class);
            System.out.println("   -> " + e.getClass().getName() + ": " + e.getStatusCode());
            System.out.println("      Content-Type: " + e.getResponseHeaders().getContentType()
                    + ", detail: " + problem.getDetail());
        }

        System.out.println("4. onStatus(409) maps the problem detail to a domain exception");
        System.out.println("   -> " + inventory.reserve(new ReservationRequest("RR-PNQ-2027-000123", "PNQ-BANER", "RR-SKU-0042", 2)));
        try {
            inventory.reserve(new ReservationRequest("RR-PNQ-2027-000124", "PNQ-BANER", "RR-SKU-0042", 50));
        } catch (OutOfStockException e) {
            System.out.println("   -> " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }

        System.out.println("5. defaultStatusHandler(5xx) while inventory is in maintenance");
        inventory.maintenance(true);
        try {
            inventory.stock("PNQ-BANER", "RR-SKU-0042");
        } catch (InventoryUnavailableException e) {
            System.out.println("   -> " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }

        System.out.println("6. exchange(): every status becomes a value, nothing is thrown");
        System.out.println("   -> " + inventory.lookup("PNQ-BANER", "RR-SKU-0042"));
        inventory.maintenance(false);
        System.out.println("   -> " + inventory.lookup("PNQ-BANER", "RR-SKU-0042"));
        System.out.println("   -> " + inventory.lookup("PNQ-BANER", "RR-SKU-9999"));
    }
}
