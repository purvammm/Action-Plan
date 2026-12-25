package in.rasoirush.order;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.restclient.RestTemplateBuilder;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

// Before: the order-service client as written in 2019
@Component
class LegacyStockClient {

    record StockLevel(String store, String sku, int available) {}

    private final RestTemplate restTemplate;

    LegacyStockClient(RestTemplateBuilder builder, @Value("${inventory.base-url}") String baseUrl) {
        this.restTemplate = builder
                .baseUri(baseUrl)
                .defaultHeader("X-Caller", "order-service")
                .build();
    }

    StockLevel stock(String store, String sku) {
        return restTemplate.getForObject("/stock/{store}/{sku}", StockLevel.class, store, sku);
    }

    RestTemplate restTemplate() {
        return restTemplate;
    }
}
