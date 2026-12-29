package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import in.rasoirush.testing.TestIssuer;

/** A token with the right scope still has to be meant for catalogue-service, and still valid. */
@CatalogueServiceTest
class CatalogueTokenValidationTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    TestIssuer keycloak;

    @Test
    void aCatalogueWriteTokenForAnotherAudienceIs401() {
        String token = keycloak.catalogueAdminToken().audience("order-service").sign();

        assertRefused("PUT price, catalogue-admin, aud order-service", token, "The aud claim is not valid");
    }

    @Test
    void anExpiredCatalogueWriteTokenIs401() {
        String token = keycloak.catalogueAdminToken().expiredAgo(Duration.ofMinutes(2)).sign();

        assertRefused("PUT price, catalogue-admin, expired 2 min ago", token, "Jwt expired at");
    }

    private void assertRefused(String what, String token, String reason) {
        MvcTestResult result = SecurityReport.print(what, mvc.put().uri("/products/RR-SKU-0311/price")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"price": 1.00}""")
                .exchange());

        assertThat(result).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(result.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE)).contains(reason);
    }
}
