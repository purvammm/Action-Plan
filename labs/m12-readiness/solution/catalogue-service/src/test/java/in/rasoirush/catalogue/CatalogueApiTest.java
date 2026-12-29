package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest
@AutoConfigureMockMvc
@AutoConfigureMetrics
@Import(TestcontainersConfiguration.class)
class CatalogueApiTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void looksUpTonedMilk() {
        assertThat(mvc.get().uri("/products/RR-SKU-0042")).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.name", name -> assertThat(name).asString().isEqualTo("Toned milk 500 ml"))
                .hasPathSatisfying("$.pricePaise", paise -> assertThat(paise).asNumber().isEqualTo(3000));
    }

    @Test
    void unknownSkuIsAProblem() {
        assertThat(mvc.get().uri("/products/RR-SKU-0000")).hasStatus(404).bodyJson()
                .hasPathSatisfying("$.type", type -> assertThat(type).asString().endsWith("/unknown-sku"));
    }

    @Test
    void pricesABasketInOneCall() {
        assertThat(mvc.get().uri("/products?sku=RR-SKU-0042&sku=RR-SKU-0107&sku=RR-SKU-0000")).hasStatusOk()
                .bodyJson().hasPathSatisfying("$.length()", n -> assertThat(n).asNumber().isEqualTo(2));
    }

    @Test
    void searchFindsPaneerFirstAndCountsEveryMatch() {
        assertThat(mvc.get().uri("/products/search?q=paneer")).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.total", total -> assertThat(total).asNumber().isEqualTo(202))
                .hasPathSatisfying("$.items[0].sku", sku -> assertThat(sku).asString().isEqualTo("RR-SKU-0107"))
                .hasPathSatisfying("$.items.length()", n -> assertThat(n).asNumber().isEqualTo(20));
    }

    @Test
    void searchIgnoresAccentsAndKnowsHinglish() {
        assertThat(mvc.get().uri("/products/search?q=cafe")).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.total", total -> assertThat(total).asNumber().isEqualTo(450));
        assertThat(mvc.get().uri("/products/search?q=dahi")).hasStatusOk().bodyJson()
                .hasPathSatisfying("$.total", total -> assertThat(total).asNumber().isEqualTo(201));
    }

    @Test
    void emptyQueryIsRejected() {
        assertThat(mvc.get().uri("/products/search?q=")).hasStatus(400);
    }

    @Test
    void prometheusScrapeHasHistogramBuckets() throws Exception {
        assertThat(mvc.get().uri("/products/search?q=chips")).hasStatusOk();
        String scrape = mvc.get().uri("/actuator/prometheus").exchange().getResponse().getContentAsString();
        assertThat(scrape).as("rasoi_catalogue_products in the scrape").contains("rasoi_catalogue_products{application=\"catalogue-service\"} 9007.0");
        assertThat(scrape).as("http.server.requests histogram buckets for /products/search (step 2)")
                .containsPattern("http_server_requests_seconds_bucket\\{application=\"catalogue-service\".*uri=\"/products/search\"");
    }
}
