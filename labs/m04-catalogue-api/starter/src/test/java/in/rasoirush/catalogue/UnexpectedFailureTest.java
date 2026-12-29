package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.BDDMockito.given;

import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** A failure nobody mapped: the client sees a 500 from the catalogue, never the internals. */
@CatalogueTest
class UnexpectedFailureTest {

    @Autowired
    MockMvcTester mvc;

    @MockitoBean
    ProductRepository products;

    @Test
    void anUnexpectedFailureIsA500WithoutInternals() throws Exception {
        given(this.products.find(anyString()))
                .willThrow(new IllegalStateException("pricing-db.internal:5432 refused role catalogue_rw"));

        MvcTestResult result = this.mvc.get().uri("/products/RR-SKU-0042").header("X-Correlation-Id", "c-7f3a9c21-baner")
                .exchange();

        assertThat(result)
                .hasStatus(HttpStatus.INTERNAL_SERVER_ERROR)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/internal-error", "title": "Internal error",
                         "instance": "urn:rasoirush:correlation:c-7f3a9c21-baner"}""");
        assertThat(result.getResponse().getContentAsString()).doesNotContain("pricing-db", "Exception", "detail");
    }
}
