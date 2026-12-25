package in.rasoirush.order;

import in.rasoirush.order.LegacyStockClient.StockLevel;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

@Component
class MigrationProbes implements ApplicationRunner {

    private final LegacyStockClient legacy;

    MigrationProbes(LegacyStockClient legacy) {
        this.legacy = legacy;
    }

    @Override
    public void run(ApplicationArguments args) {
        // Step 1 of the migration: wrap the configured RestTemplate. The RestClient reuses its
        // request factory, interceptors, converters, base URI and error handler.
        RestClient bridged = RestClient.create(legacy.restTemplate());

        System.out.println("RestTemplate.getForObject");
        System.out.println("   -> " + legacy.stock("PNQ-BANER", "RR-SKU-0042"));
        System.out.println("RestClient.create(restTemplate), then get().retrieve().body()");
        System.out.println("   -> " + bridged.get().uri("/stock/{store}/{sku}", "PNQ-BANER", "RR-SKU-0042")
                .retrieve().body(StockLevel.class));

        System.out.println("both on a 404");
        try {
            legacy.stock("PNQ-BANER", "RR-SKU-9999");
        } catch (HttpClientErrorException e) {
            System.out.println("   RestTemplate -> " + e.getClass().getName());
        }
        try {
            bridged.get().uri("/stock/{store}/{sku}", "PNQ-BANER", "RR-SKU-9999").retrieve().body(StockLevel.class);
        } catch (HttpClientErrorException e) {
            System.out.println("   RestClient   -> " + e.getClass().getName());
        }
    }
}
