package in.rasoirush.order;

import static in.rasoirush.testing.TestIssuer.ANANYA;
import static in.rasoirush.testing.TestIssuer.ROHAN;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import in.rasoirush.testing.TestIssuer;

/**
 * Object-level authorisation (BOLA, OWASP API1). Ananya and Rohan both hold valid tokens with the
 * right scopes; only the owner of an order may read or change it. Somebody else's order is a 404,
 * so the answer does not confirm that the order exists.
 */
@OrderServiceTest
class OwnershipTest {

    static final String ANANYAS_ORDER = "RR-PNQ-2027-000123";

    @Autowired
    MockMvcTester mvc;

    @Autowired
    TestIssuer keycloak;

    @Autowired
    JdbcClient jdbc;

    @BeforeEach
    void noDeliveryNotes() {
        jdbc.sql("update orders set delivery_note = null").update();
    }

    @Test
    void ananyaListsOnlyHerOwnOrders() {
        MvcTestResult result = SecurityReport.print("ananya GET /orders/mine",
                mvc.get().uri("/orders/mine").header(HttpHeaders.AUTHORIZATION, bearer(ANANYA)).exchange());

        assertThat(result)
                .hasStatusOk()
                .bodyJson()
                .isStrictlyEqualTo("""
                        [{"orderNumber": "RR-PNQ-2027-000124", "storeCode": "PNQ-BANER", "status": "PLACED", "total": 249.00,
                          "deliverTo": "Flat 12, Sai Residency, Baner, Pune 411045", "deliveryNote": null,
                          "placedAt": "2027-10-29T13:30:00Z"},
                         {"orderNumber": "RR-PNQ-2027-000123", "storeCode": "PNQ-BANER", "status": "DELIVERED", "total": 85.00,
                          "deliverTo": "Flat 12, Sai Residency, Baner, Pune 411045", "deliveryNote": null,
                          "placedAt": "2027-10-25T13:40:00Z"}]""");
    }

    @Test
    void ananyaReadsHerOwnOrder() {
        MvcTestResult result = SecurityReport.print("ananya GET /orders/" + ANANYAS_ORDER,
                mvc.get().uri("/orders/{orderNumber}", ANANYAS_ORDER).header(HttpHeaders.AUTHORIZATION, bearer(ANANYA)).exchange());

        assertThat(result)
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"orderNumber": "RR-PNQ-2027-000123", "status": "DELIVERED", "total": 85.00}""");
    }

    @Test
    void rohanGets404ForAnanyasOrder() {
        MvcTestResult result = SecurityReport.print("rohan GET /orders/" + ANANYAS_ORDER,
                mvc.get().uri("/orders/{orderNumber}", ANANYAS_ORDER).header(HttpHeaders.AUTHORIZATION, bearer(ROHAN)).exchange());

        assertThat(result)
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"type": "https://api.rasoirush.in/problems/order-not-found", "status": 404}""");
    }

    @Test
    void rohanCannotChangeTheDeliveryNoteOfAnanyasOrder() {
        MvcTestResult result = SecurityReport.print("rohan PATCH " + ANANYAS_ORDER + "/delivery-note",
                mvc.patch().uri("/orders/{orderNumber}/delivery-note", ANANYAS_ORDER)
                        .header(HttpHeaders.AUTHORIZATION, bearer(ROHAN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"note": "Hand it to the neighbour in flat 14"}""")
                        .exchange());

        assertThat(result).hasStatus(HttpStatus.NOT_FOUND);
        String note = jdbc.sql("select delivery_note from orders where order_number = ?")
                .param(ANANYAS_ORDER).query(String.class).optional().orElse(null);
        assertThat(note).as("delivery note of Ananya's order after Rohan's PATCH").isNull();
    }

    private String bearer(String subject) {
        return "Bearer " + keycloak.token(subject).sign();
    }
}
