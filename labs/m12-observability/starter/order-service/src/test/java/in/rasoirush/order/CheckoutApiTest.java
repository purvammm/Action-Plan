package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureMetrics
@Import(TestcontainersConfiguration.class)
class CheckoutApiTest {

    static final Downstream downstream = start();

    @Autowired
    MockMvcTester mvc;

    static Downstream start() {
        try {
            return new Downstream(5);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void downstreamUrls(DynamicPropertyRegistry registry) {
        registry.add("spring.http.serviceclient.catalogue.base-url", downstream::url);
        registry.add("spring.http.serviceclient.paysetu.base-url", downstream::url);
        registry.add("paysetu.signing-key", () -> Downstream.KEY);
    }

    @AfterAll
    static void stop() {
        downstream.close();
    }

    private MockMvcTester.MockMvcRequestBuilder post(String json) {
        return mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).content(json);
    }

    @Test
    void ananyaPlacesAnOrderAndPaySetuIsAsked() {
        assertThat(post("""
                {"customer": "ananya", "storeCode": "PNQ-BANER", "upiId": "ananya@paysetu",
                 "lines": [{"sku": "RR-SKU-0042", "quantity": 2}, {"sku": "RR-SKU-0107", "quantity": 1}]}"""))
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
                 "lines": [{"sku": "RR-SKU-0999", "quantity": 1}]}"""))
                .hasStatus(422).bodyJson()
                .hasPathSatisfying("$.type", type -> assertThat(type).asString().endsWith("/unknown-sku"));
    }

    @Test
    void anUnknownStoreIsABadRequest() {
        assertThat(post("""
                {"customer": "meera", "storeCode": "HYD-EVERYWHERE", "upiId": "meera@paysetu",
                 "lines": [{"sku": "RR-SKU-0042", "quantity": 1}]}"""))
                .hasStatus(400);
    }

    @Test
    void checkoutTimerHasBucketsAndAnOutcomeForFailuresToo() throws Exception {
        post("""
                {"customer": "meera", "storeCode": "HYD-GACHI", "upiId": "meera@paysetu",
                 "lines": [{"sku": "RR-SKU-0042", "quantity": 1}]}""").exchange();
        post("""
                {"customer": "meera", "storeCode": "HYD-GACHI", "upiId": "meera@paysetu",
                 "lines": [{"sku": "RR-SKU-0998", "quantity": 1}]}""").exchange();
        String scrape = mvc.get().uri("/actuator/prometheus").exchange().getResponse().getContentAsString();
        assertThat(scrape).as("rasoi.checkout bucket at the 100 ms SLO for a placed order (step 2)")
                .contains("rasoi_checkout_seconds_bucket{application=\"order-service\",outcome=\"placed\",store=\"HYD-GACHI\",le=\"0.1\"}");
        assertThat(scrape).as("rasoi.checkout timing the rejected order too (step 2)")
                .contains("rasoi_checkout_seconds_count{application=\"order-service\",outcome=\"rejected\",store=\"HYD-GACHI\"}");
        assertThat(scrape).as("http.server.requests histogram buckets (step 2)")
                .contains("http_server_requests_seconds_bucket{application=\"order-service\"");
    }
}
