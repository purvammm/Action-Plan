package in.rasoirush.order;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** One application context for every order-service test, wired to one {@link Downstream}. */
@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureMetrics
@Import(TestcontainersConfiguration.class)
abstract class OrderServiceTest {

    static final Downstream downstream = new Downstream();

    static final String ANANYA = """
            {"customer": "ananya", "storeCode": "PNQ-BANER", "upiId": "ananya@paysetu",
             "lines": [{"sku": "RR-SKU-0042", "quantity": 2}, {"sku": "RR-SKU-0107", "quantity": 1}]}""";

    @Autowired
    MockMvcTester mvc;

    @DynamicPropertySource
    static void downstreamUrls(DynamicPropertyRegistry registry) {
        registry.add("spring.http.serviceclient.catalogue.base-url", downstream::url);
        registry.add("spring.http.serviceclient.paysetu.base-url", downstream::url);
        registry.add("paysetu.signing-key", () -> Downstream.KEY);
    }

    @BeforeEach
    void resetDownstream() {
        downstream.reset();
    }

    MockMvcTester.MockMvcRequestBuilder post(String json, String idempotencyKey) {
        return mvc.post().uri("/orders").contentType(MediaType.APPLICATION_JSON).header("Idempotency-Key", idempotencyKey).content(json);
    }
}
