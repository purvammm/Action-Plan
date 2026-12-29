package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** GET /products/{sku} as installed apps call it: no API-Version header, so version 1.0. */
@CatalogueTest
class ProductReadTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void aProductHasFourFieldsAndAStrongEtag() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042"))
                .hasStatusOk()
                .hasHeader("ETag", "\"v1\"")
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "category": "dairy", "price": 30.00}""");
    }

    @Test
    void anUnknownSkuIsAProductNotFoundProblem() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-9999"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/product-not-found", "title": "Product not found",
                         "status": 404, "sku": "RR-SKU-9999"}""");
    }

    @Test
    void aMalformedSkuIsRejectedBeforeAnyQuery() {
        assertThat(this.mvc.get().uri("/products/milk"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/validation-failed",
                         "errors": [{"parameter": "sku", "detail": "must be a SKU such as RR-SKU-0042"}]}""");
    }

    @Test
    void cachesMayKeepItAMinuteButMustKeyOnTheVersion() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0107"))
                .hasStatusOk()
                .hasHeader("Cache-Control", "max-age=60")
                .hasHeader("Vary", "API-Version");
    }
}
