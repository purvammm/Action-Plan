package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@WebMvcTest
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ProblemCatalogueTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    @Order(1)
    void invalidOrder() throws Exception {
        show("POST /orders (bad PIN code, quantity 0)", mvc.post().uri("/orders").header("X-Correlation-Id", "a1b2c3")
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"storeCode":"PNQ-BANER","deliverTo":{"line1":"Flat 4, Sus Road","pinCode":"41104"},
                         "lines":[{"sku":"RR-SKU-0042","quantity":0}]}""").exchange(), 400);
    }

    @Test
    @Order(2)
    void unknownProduct() throws Exception {
        show("GET /products/RR-SKU-9999", mvc.get().uri("/products/RR-SKU-9999").header("X-Correlation-Id", "a1b2c4")
                .exchange(), 404);
    }

    @Test
    @Order(3)
    void pinCodeNotServed() throws Exception {
        show("POST /orders (Rohan's PIN code at the Baner store)", mvc.post().uri("/orders")
                .header("X-Correlation-Id", "a1b2c5").contentType(MediaType.APPLICATION_JSON).content("""
                        {"storeCode":"PNQ-BANER","deliverTo":{"line1":"HSR Layout","pinCode":"560102"},
                         "lines":[{"sku":"RR-SKU-0042","quantity":2}]}""").exchange(), 422);
    }

    @Test
    @Order(4)
    void frameworkException() throws Exception {
        show("DELETE /products/RR-SKU-0042", mvc.delete().uri("/products/RR-SKU-0042").header("X-Correlation-Id", "a1b2c6")
                .exchange(), 405);
    }

    @Test
    @Order(5)
    void unexpectedFailure() throws Exception {
        show("GET /reports/daily", mvc.get().uri("/reports/daily").header("X-Correlation-Id", "a1b2c7").exchange(), 500);
    }

    private static void show(String request, MvcTestResult result, int expected) throws Exception {
        System.out.println("> " + request);
        System.out.println("< " + result.getResponse().getStatus() + " " + result.getResponse().getContentType());
        System.out.println("  " + result.getResponse().getContentAsString());
        assertThat(result).hasStatus(expected);
        assertThat(result.getResponse().getContentAsString()).doesNotContain("Exception", "report-db");
    }
}
