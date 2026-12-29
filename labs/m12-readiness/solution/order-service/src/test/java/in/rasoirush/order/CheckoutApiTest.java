package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;

class CheckoutApiTest extends OrderServiceTest {

    @Test
    void ananyaPlacesAnOrderAndPaySetuIsAsked() {
        assertThat(post(ANANYA, UUID.randomUUID().toString()))
                .hasStatus(201).bodyJson()
                .hasPathSatisfying("$.orderRef", ref -> assertThat(ref).asString().matches("RR-PNQ-\\d{4}-\\d{6}"))
                .hasPathSatisfying("$.totalPaise", total -> assertThat(total).asNumber().isEqualTo(15500))
                .hasPathSatisfying("$.status", status -> assertThat(status).asString().isEqualTo("PAYMENT_REQUESTED"))
                .hasPathSatisfying("$.collectRef", ref -> assertThat(ref).asString().startsWith("PSC-"));
        assertThat(downstream.badSignatures).hasValue(0);
    }

    @Test
    void unknownSkuIsRejectedBeforePayment() {
        assertThat(post("""
                {"customer": "rohan", "storeCode": "BLR-HSR", "upiId": "rohan@paysetu",
                 "lines": [{"sku": "RR-SKU-0999", "quantity": 1}]}""", UUID.randomUUID().toString()))
                .hasStatus(422).bodyJson()
                .hasPathSatisfying("$.type", type -> assertThat(type).asString().endsWith("/unknown-sku"));
        assertThat(downstream.collectRequests).hasValue(0);
    }

    @Test
    void anUnknownStoreIsABadRequest() {
        assertThat(post(ANANYA.replace("PNQ-BANER", "HYD-EVERYWHERE"), UUID.randomUUID().toString())).hasStatus(400);
    }

    @Test
    void checkoutTimerHasBucketsAndAnOutcomeForFailuresToo() throws Exception {
        post(ANANYA.replace("PNQ-BANER", "HYD-GACHI"), UUID.randomUUID().toString()).exchange();
        post(ANANYA.replace("PNQ-BANER", "HYD-GACHI").replace("RR-SKU-0107", "RR-SKU-0998"), UUID.randomUUID().toString()).exchange();
        String scrape = mvc.get().uri("/actuator/prometheus").exchange().getResponse().getContentAsString();
        assertThat(scrape).as("rasoi.checkout bucket at the 100 ms SLO for a placed order")
                .contains("rasoi_checkout_seconds_bucket{application=\"order-service\",outcome=\"placed\",store=\"HYD-GACHI\",le=\"0.1\"}");
        assertThat(scrape).as("rasoi.checkout timing the rejected order too")
                .contains("rasoi_checkout_seconds_count{application=\"order-service\",outcome=\"rejected\",store=\"HYD-GACHI\"}");
        assertThat(scrape).as("http.server.requests histogram buckets")
                .contains("http_server_requests_seconds_bucket{application=\"order-service\"");
    }
}
