package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.web.client.RestClient;

import au.com.dius.pact.consumer.MockServer;
import au.com.dius.pact.consumer.dsl.PactDslJsonBody;
import au.com.dius.pact.consumer.dsl.PactDslWithProvider;
import au.com.dius.pact.consumer.junit5.PactConsumerTestExt;
import au.com.dius.pact.consumer.junit5.PactTestFor;
import au.com.dius.pact.core.model.V4Pact;
import au.com.dius.pact.core.model.annotations.Pact;
import in.rasoirush.order.domain.Checkout.CartLine;

/**
 * order-service as the consumer of inventory-service's reservation API. Each @Pact method records one
 * interaction; the test drives the real InventoryClient against Pact's mock provider, and Pact writes
 * target/pacts/order-service-inventory-service.json for inventory-provider to verify.
 */
@ExtendWith(PactConsumerTestExt.class)
@PactTestFor(providerName = "inventory-service")
class InventoryClientPactTest {

    static final String ORDER = "RR-PNQ-2027-000123";
    static final List<CartLine> TWO_PACKS = List.of(new CartLine("RR-SKU-0042", "Toned milk 500 ml", 2, new BigDecimal("30.00")));

    @Pact(consumer = "order-service")
    V4Pact reserveTwoPacks(PactDslWithProvider builder) {
        return builder
                .given("RR-SKU-0042 has 50 packs at PNQ-BANER")
                .uponReceiving("a reservation of 2 packs of RR-SKU-0042 for RR-PNQ-2027-000123")
                    .method("POST").path("/stores/PNQ-BANER/reservations")
                    .headers(Map.of("Content-Type", "application/json"))
                    .body(new PactDslJsonBody()
                            .stringValue("sku", "RR-SKU-0042")
                            .integerType("quantity", 2)
                            .stringValue("orderRef", ORDER))
                .willRespondWith()
                    .status(201)
                    .body(new PactDslJsonBody().integerType("reservationId", 1))
                .toPact(V4Pact.class);
    }

    @Test
    @PactTestFor(pactMethod = "reserveTwoPacks")
    void reservesTheLine(MockServer inventory) {
        assertThat(client(inventory).reserve(ORDER, "PNQ-BANER", TWO_PACKS)).isTrue();
    }

    // STEP 6: the second answer order-service relies on: sold out is a 409, not an error.
    @Pact(consumer = "order-service")
    V4Pact soldOut(PactDslWithProvider builder) {
        return builder
                .given("RR-SKU-0042 is sold out at PNQ-BANER")
                .uponReceiving("a reservation of 2 packs of RR-SKU-0042 when none are left")
                    .method("POST").path("/stores/PNQ-BANER/reservations")
                    .headers(Map.of("Content-Type", "application/json"))
                    .body(new PactDslJsonBody()
                            .stringValue("sku", "RR-SKU-0042")
                            .integerType("quantity", 2)
                            .stringValue("orderRef", ORDER))
                .willRespondWith()
                    .status(409)
                .toPact(V4Pact.class);
    }

    @Test
    @PactTestFor(pactMethod = "soldOut")
    void reportsSoldOut(MockServer inventory) {
        assertThat(client(inventory).reserve(ORDER, "PNQ-BANER", TWO_PACKS)).isFalse();
    }

    @Pact(consumer = "order-service")
    V4Pact release(PactDslWithProvider builder) {
        return builder
                .given("RR-PNQ-2027-000123 holds a reservation at PNQ-BANER")
                .uponReceiving("the release of the reservations of RR-PNQ-2027-000123")
                    .method("DELETE").path("/stores/PNQ-BANER/reservations/RR-PNQ-2027-000123")
                .willRespondWith()
                    .status(204)
                .toPact(V4Pact.class);
    }

    @Test
    @PactTestFor(pactMethod = "release")
    void releasesTheOrder(MockServer inventory) {
        assertThatCode(() -> client(inventory).release(ORDER, "PNQ-BANER")).doesNotThrowAnyException();
    }

    private static InventoryClient client(MockServer inventory) {
        return new InventoryClient(RestClient.builder(), new InventoryProperties(inventory.getUrl()));
    }
}
