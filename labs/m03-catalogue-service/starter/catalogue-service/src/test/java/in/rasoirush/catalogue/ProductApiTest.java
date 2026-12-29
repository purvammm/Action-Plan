package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** The HTTP contract of GET /products and GET /products/{sku}, through the real filter chain. */
@CatalogueTest
class ProductApiTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void productComesFromTheCatalogue() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042"))
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "category": "dairy", "price": 30.00}""");
    }

    @Test
    void unknownSkuIsAProblemDetail() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-9999"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/product-not-found", "status": 404, "sku": "RR-SKU-9999"}""");
    }

    @Test
    void theListHasTheSevenCanonicalProductsInNameOrder() {
        assertThat(this.mvc.get().uri("/products"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$[*].sku")
                .asArray()
                .containsExactly("RR-SKU-0866", "RR-SKU-0230", "RR-SKU-0311", "RR-SKU-0107", "RR-SKU-0725",
                        "RR-SKU-0042", "RR-SKU-0518");
    }

    @Test
    void theStarterEchoesTheGatewaysCorrelationId() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0107").header("X-Correlation-Id", "c-7f3a9c21-baner"))
                .hasStatusOk()
                .hasHeader("X-Correlation-Id", "c-7f3a9c21-baner");
    }

    @Test
    void theStarterGivesEveryOtherRequestAFreshId() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0107"))
                .hasStatusOk()
                .headers()
                .hasHeaderSatisfying("X-Correlation-Id",
                        (values) -> assertThat(values).singleElement().asString().hasSize(36));
    }
}
