package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** The web shop reads the catalogue from the browser: the response must name its origin. */
@CatalogueServiceTest
class CatalogueCorsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void theWebShopMayReadTheCatalogueCrossOrigin() {
        MvcTestResult result = SecurityReport.print("GET /products from http://localhost:5173",
                mvc.get().uri("/products").header(HttpHeaders.ORIGIN, "http://localhost:5173").exchange());

        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN)).isEqualTo("http://localhost:5173");
    }
}
