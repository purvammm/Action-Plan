package in.rasoirush.catalogue;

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

/** Browsing is public; changing a price needs the catalogue:write scope. */
@CatalogueServiceTest
class CatalogueScopeTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    TestIssuer keycloak;

    @Test
    void anyoneCanReadAProductWithoutAToken() {
        MvcTestResult result = SecurityReport.print("anonymous GET /products/RR-SKU-0107", mvc.get().uri("/products/RR-SKU-0107").exchange());

        assertThat(result)
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"sku": "RR-SKU-0107", "name": "Paneer 200 g"}""");
    }

    @Test
    void aPriceChangeWithoutATokenIs401() {
        assertThat(changePrice("PUT price, no token", null)).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void aCustomersTokenCannotChangeAPrice() {
        // Ananya's token from the web shop: valid, meant for catalogue-service too, but no catalogue:write.
        MvcTestResult result = changePrice("PUT price, ananya (no catalogue:write)", keycloak.token(ANANYA).sign());

        assertThat(result).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(result.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE)).contains("error=\"insufficient_scope\"");
    }

    @Test
    void theBackOfficeChangesAPriceWithCatalogueWrite() {
        assertThat(changePrice("PUT price, catalogue-admin", keycloak.catalogueAdminToken().sign()))
                .hasStatusOk()
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"sku": "RR-SKU-0042", "price": 32.00}""");
    }

    private MvcTestResult changePrice(String what, String token) {
        var request = mvc.put().uri("/products/RR-SKU-0042/price")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"price": 32.00}""");
        if (token != null) {
            request = request.header(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return SecurityReport.print(what, request.exchange());
    }
}
