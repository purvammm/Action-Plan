package in.rasoirush.order;

import java.util.List;

import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import in.rasoirush.order.domain.Checkout.CartLine;
import in.rasoirush.order.domain.Ports.StockClient;

/**
 * inventory-service's reservation API (lab 5): one reservation per order line, released together.
 * The records list only the fields order-service reads; the contract test pins exactly these.
 */
@Component
class InventoryClient implements StockClient {

    record ReservationRequest(String sku, int quantity, String orderRef) {
    }

    record Reservation(long reservationId) {
    }

    private final RestClient http;

    InventoryClient(RestClient.Builder builder, InventoryProperties properties) {
        this.http = builder.baseUrl(properties.baseUrl()).build();
    }

    @Override
    public boolean reserve(String orderNumber, String storeCode, List<CartLine> lines) {
        for (int i = 0; i < lines.size(); i++) {
            CartLine line = lines.get(i);
            boolean reserved = http.post().uri("/stores/{storeCode}/reservations", storeCode)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(new ReservationRequest(line.sku(), line.quantity(), orderNumber))
                    .exchange((request, response) -> switch (response.getStatusCode().value()) {
                        case 201 -> response.bodyTo(Reservation.class) != null;
                        case 409 -> false;   // sold out: a normal answer, not a failure
                        default -> throw new IllegalStateException("inventory-service answered " + response.getStatusCode());
                    });
            if (!reserved) {
                if (i > 0) {
                    release(orderNumber, storeCode);   // give back the lines reserved so far
                }
                return false;
            }
        }
        return true;
    }

    @Override
    public void release(String orderNumber, String storeCode) {
        http.delete().uri("/stores/{storeCode}/reservations/{orderRef}", storeCode, orderNumber)
                .retrieve()
                .toBodilessEntity();
    }
}
