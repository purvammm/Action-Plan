package in.rasoirush.order;

import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.json.JsonMapper;

@Component
public class InventoryClient {

    public record StockLevel(String store, String sku, int available) {}
    public record ReservationRequest(String orderId, String store, String sku, int quantity) {}
    public record Reservation(String reservationId, String orderId, int quantity) {}
    record InventoryProblem(String type, String detail, Integer available) {}

    public sealed interface StockLookup {
        record Found(StockLevel level) implements StockLookup {}
        record UnknownSku(String sku) implements StockLookup {}
        record Unavailable(String retryAfter) implements StockLookup {}
    }

    private final RestClient rest;
    private final JsonMapper json;

    InventoryClient(RestClient.Builder builder, JsonMapper json, @Value("${inventory.base-url}") String baseUrl) {
        this.json = json;
        this.rest = builder                                    // a fresh prototype from Boot
                .baseUrl(baseUrl)
                .defaultHeader("X-Caller", "order-service")
                .requestInterceptor((request, body, execution) -> {
                    request.getHeaders().set("X-Correlation-Id", MDC.get("correlationId"));
                    return execution.execute(request, body);
                })
                .defaultStatusHandler(HttpStatusCode::is5xxServerError, (request, response) -> {
                    throw new InventoryUnavailableException(response.getStatusCode().value(),
                            response.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                })
                .build();
    }

    // retrieve(): 2xx -> body; 4xx/5xx -> exception (default handlers, or yours)
    public StockLevel stock(String store, String sku) {
        return rest.get().uri("/stock/{store}/{sku}", store, sku)
                .retrieve()
                .body(StockLevel.class);
    }

    public ResponseEntity<StockLevel> stockEntity(String store, String sku) {
        return rest.get().uri("/stock/{store}/{sku}", store, sku)
                .retrieve()
                .toEntity(StockLevel.class);
    }

    // Error mapping: turn inventory's 409 problem detail into a domain exception
    public Reservation reserve(ReservationRequest request) {
        return rest.post().uri("/reservations")
                .body(request)
                .retrieve()
                .onStatus(status -> status.value() == 409, (req, response) -> {
                    InventoryProblem problem = json.readValue(response.getBody(), InventoryProblem.class);
                    throw new OutOfStockException(request.sku(), request.store(), problem.available());
                })
                .body(Reservation.class);
    }

    // exchange(): no status handlers run; you decide what every status means
    public StockLookup lookup(String store, String sku) {
        return rest.get().uri("/stock/{store}/{sku}", store, sku)
                .exchange((request, response) -> switch (response.getStatusCode().value()) {
                    case 200 -> new StockLookup.Found(response.bodyTo(StockLevel.class));
                    case 404 -> new StockLookup.UnknownSku(sku);
                    case 503 -> new StockLookup.Unavailable(response.getHeaders().getFirst(HttpHeaders.RETRY_AFTER));
                    default -> throw new IllegalStateException("inventory answered " + response.getStatusCode());
                });
    }

    public void maintenance(boolean on) {
        rest.post().uri("/admin/maintenance/{on}", on).retrieve().toBodilessEntity();
    }
}
