package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** GET /products/{sku}: what the page holds, ETags, 404, and the counters behind the hit ratio. */
@CatalogueTest
class ProductPageApiTest {

    @Autowired MockMvcTester mvc;
    @Autowired JdbcClient jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired CountingPageQuery query;
    @Autowired JsonMapper json;

    @BeforeEach
    void reset() {
        TestSupport.reset(this.jdbc, this.redis, this.query);
    }

    @Test
    void aPageHasTheProductItsReviewsAndWhatIsBoughtWithIt() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042"))
                .hasStatusOk()
                .hasHeader("ETag", "\"v1\"")
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "price": 30.00, "packSize": "500 ml",
                         "mrp": 32.00, "version": 1}""")
                .extractingPath("$.boughtTogether").asArray().hasSize(3);
    }

    @Test
    void aMatchingIfNoneMatchGets304() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042")).hasStatusOk();

        assertThat(this.mvc.get().uri("/products/RR-SKU-0042").header("If-None-Match", "\"v1\""))
                .hasStatus(HttpStatus.NOT_MODIFIED);
    }

    @Test
    void anUnknownSkuIs404() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-9999"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
    }

    @Test
    void readsAndDatabaseLoadsAreCounted() throws Exception {
        double reads = metric("catalogue.product.page.reads");
        double loads = metric("catalogue.product.page.loads");

        this.mvc.get().uri("/products/RR-SKU-0107").exchange();
        this.mvc.get().uri("/products/RR-SKU-0107").exchange();

        assertThat(metric("catalogue.product.page.reads") - reads).isEqualTo(2.0);
        assertThat(metric("catalogue.product.page.loads") - loads).as("loads with a working cache").isEqualTo(1.0);
    }

    private double metric(String name) throws Exception {
        String body = this.mvc.get().uri("/actuator/metrics/" + name).exchange().getResponse().getContentAsString();
        return this.json.readTree(body).at("/measurements/0/value").asDouble();
    }
}
