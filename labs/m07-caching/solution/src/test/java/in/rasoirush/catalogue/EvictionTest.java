package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.support.TransactionTemplate;

/** Step 3: every write removes the page it changed, after the commit (lessons 7.1 and 7.3). */
@CatalogueTest
class EvictionTest {

    @Autowired MockMvcTester mvc;
    @Autowired ProductPages pages;
    @Autowired JdbcClient jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired CountingPageQuery query;
    @Autowired TransactionTemplate transactions;

    @BeforeEach
    void reset() {
        TestSupport.reset(this.jdbc, this.redis, this.query);
    }

    @Test
    void anUpdateRemovesThePageSoTheNextReadIsFresh() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042")).bodyJson().extractingPath("$.price").isEqualTo(30.00);

        assertThat(this.mvc.put().uri("/products/RR-SKU-0042").header("If-Match", "\"v1\"")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"name": "Toned milk 500 ml", "category": "dairy", "price": 32.00}"""))
                .hasStatus(HttpStatus.NO_CONTENT);

        assertThat(this.mvc.get().uri("/products/RR-SKU-0042")).hasHeader("ETag", "\"v2\"").bodyJson()
                .extractingPath("$.price").isEqualTo(32.00);
        assertThat(this.query.loads()).as("loads: before and after the update").isEqualTo(2);
    }

    @Test
    void aPriceAdjustmentRemovesThePage() {
        this.pages.page("RR-SKU-0311");

        assertThat(this.mvc.post().uri("/products/RR-SKU-0311/price-adjustments")
                .header("Idempotency-Key", "\"0f6b3c2a-3d1e-4c5f-9a7b-1e2d3c4b5a69\"")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"percent": -10, "reason": "Diwali sale"}"""))
                .hasStatus(HttpStatus.CREATED);

        assertThat(this.pages.page("RR-SKU-0311")).get().extracting(ProductPage::price).isEqualTo(new BigDecimal("40.50"));
    }

    @Test
    void aRejectedUpdateKeepsTheCachedPage() {
        this.pages.page("RR-SKU-0042");

        assertThat(this.mvc.put().uri("/products/RR-SKU-0042").header("If-Match", "\"v9\"")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"name": "Toned milk 500 ml", "category": "dairy", "price": 32.00}"""))
                .hasStatus(HttpStatus.PRECONDITION_FAILED);

        assertThat(this.redis.hasKey("product-pages::RR-SKU-0042")).isTrue();
        assertThat(this.query.loads()).isEqualTo(1);
    }

    @Test
    void theEvictionWaitsForTheCommit() {
        this.pages.page("RR-SKU-0042");

        this.transactions.executeWithoutResult((status) -> {
            this.pages.update("RR-SKU-0042", "Toned milk 500 ml", "dairy", new BigDecimal("31.00"), 1);
            // A reader on another pod may still see the old page here: the new price is not committed yet.
            assertThat(this.redis.hasKey("product-pages::RR-SKU-0042")).as("cached until the commit").isTrue();
        });

        assertThat(this.redis.hasKey("product-pages::RR-SKU-0042")).as("cached after the commit").isFalse();
    }
}
