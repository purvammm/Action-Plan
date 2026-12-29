package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Framework failures get catalogue types too, and support can find a request by its instance. */
@CatalogueTest
class ProblemDetailsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void malformedJsonIsAProblemDetail() {
        assertThat(this.mvc.post().uri("/products").contentType(MediaType.APPLICATION_JSON).content("{\"sku\": "))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/malformed-body", "title": "Malformed request body"}""");
    }

    @Test
    void aWrongMethodGetsAllowAndACatalogueType() {
        assertThat(this.mvc.delete().uri("/products/RR-SKU-0042"))
                .hasStatus(HttpStatus.METHOD_NOT_ALLOWED)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/method-not-allowed", "title": "Method not allowed"}""");
    }

    @Test
    void theCorrelationIdBecomesTheInstance() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-9999").header("X-Correlation-Id", "c-7f3a9c21-baner"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .bodyJson()
                .extractingPath("$.instance").isEqualTo("urn:rasoirush:correlation:c-7f3a9c21-baner");
    }

    @Test
    void anUnknownApiVersionIsAProblemDetail() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042").header("API-Version", "3.0"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/unsupported-api-version",
                         "detail": "Invalid API version: '3.0.0'."}""");
    }
}
