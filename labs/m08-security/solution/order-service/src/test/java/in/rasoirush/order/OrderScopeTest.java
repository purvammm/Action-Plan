package in.rasoirush.order;

import static in.rasoirush.testing.TestIssuer.ANANYA;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import in.rasoirush.testing.TestIssuer;

/** A valid token is not enough: reading needs orders:read, changing needs orders:write (403 otherwise). */
@OrderServiceTest
class OrderScopeTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    TestIssuer keycloak;

    @Test
    void readingOrdersWithoutTheOrdersReadScopeIs403() {
        String token = keycloak.token(ANANYA).scope("openid profile").sign();

        MvcTestResult result = SecurityReport.print("GET /orders/mine, scope openid profile",
                mvc.get().uri("/orders/mine").header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange());

        assertThat(result).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(result.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE)).contains("error=\"insufficient_scope\"");
    }

    @Test
    void changingADeliveryNoteWithoutTheOrdersWriteScopeIs403() {
        String token = keycloak.token(ANANYA).scope("openid profile orders:read").sign();

        MvcTestResult result = SecurityReport.print("PATCH delivery note, no orders:write",
                mvc.patch().uri("/orders/RR-PNQ-2027-000124/delivery-note")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"note": "Leave it with the security guard"}""")
                        .exchange());

        assertThat(result).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(result.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE)).contains("error=\"insufficient_scope\"");
    }
}
