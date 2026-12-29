package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** ETag, If-None-Match and If-Match on curd (RR-SKU-0311): two packers, one stale copy (lesson 4.7). */
@CatalogueTest
class ConditionalRequestsTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void curdAtVersionOne() {
        this.jdbc.sql("update product set name = 'Curd 400 g', category = 'dairy', price = 45.00, version = 1 where sku = 'RR-SKU-0311'")
                .update();
    }

    @Test
    void aMatchingIfNoneMatchGets304WithoutABody() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0311").header("If-None-Match", "\"v1\""))
                .hasStatus(HttpStatus.NOT_MODIFIED)
                .hasHeader("ETag", "\"v1\"")
                .body().isEmpty();
    }

    @Test
    void anUpdateWithTheCurrentEtagSucceedsAndGetsTheNextOne() {
        assertThat(update("\"v1\"", "42.00")).hasStatus(HttpStatus.NO_CONTENT).hasHeader("ETag", "\"v2\"");

        assertThat(this.mvc.get().uri("/products/RR-SKU-0311")).hasHeader("ETag", "\"v2\"").bodyJson()
                .extractingPath("$.price").isEqualTo(42.00);
    }

    @Test
    void theSecondPackerGets412AndTheFirstPackersPriceStays() {
        // Packer A and packer B both read version 1; A saves first, B saves from the stale copy.
        assertThat(update("\"v1\"", "42.00")).hasStatus(HttpStatus.NO_CONTENT);

        assertThat(update("\"v1\"", "48.00"))
                .hasStatus(HttpStatus.PRECONDITION_FAILED)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .hasHeader("ETag", "\"v2\"")
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/precondition-failed", "status": 412,
                         "sku": "RR-SKU-0311", "currentEtag": "\\"v2\\""}""");
        assertThat(this.jdbc.sql("select price from product where sku = 'RR-SKU-0311'").query(String.class).single())
                .isEqualTo("42.00");
    }

    @Test
    void anUpdateWithoutIfMatchGets428() {
        assertThat(update(null, "48.00"))
                .hasStatus(HttpStatus.PRECONDITION_REQUIRED)
                .bodyJson()
                .extractingPath("$.type").isEqualTo("https://api.rasoirush.in/problems/precondition-required");
    }

    @Test
    void aWeakEtagNeverMatchesIfMatch() {
        assertThat(update("W/\"v1\"", "48.00")).hasStatus(HttpStatus.PRECONDITION_FAILED);
    }

    @Test
    void anUpdateOfAnUnknownProductIs404() {
        assertThat(this.mvc.put().uri("/products/RR-SKU-9999").header("If-Match", "\"v1\"")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name": "Curd 400 g", "category": "dairy", "price": 48.00}"""))
                .hasStatus(HttpStatus.NOT_FOUND);
    }

    private MockMvcTester.MockMvcRequestBuilder update(String ifMatch, String price) {
        MockMvcTester.MockMvcRequestBuilder request = this.mvc.put().uri("/products/RR-SKU-0311")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name": "Curd 400 g", "category": "dairy", "price": %s}""".formatted(price));
        return ifMatch == null ? request : request.header("If-Match", ifMatch);
    }
}
