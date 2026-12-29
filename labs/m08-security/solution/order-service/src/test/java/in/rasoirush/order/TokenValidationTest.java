package in.rasoirush.order;

import static in.rasoirush.testing.TestIssuer.ANANYA;
import static in.rasoirush.testing.TestIssuer.ROHAN;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

import in.rasoirush.testing.TestIssuer;

/**
 * Which tokens get in. Each token is a real signed JWT, checked by the real NimbusJwtDecoder
 * against the JWK Set that TestIssuer serves. A refusal is a 401 whose WWW-Authenticate header
 * names the reason (RFC 6750).
 */
@OrderServiceTest
class TokenValidationTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    TestIssuer keycloak;

    @Test
    void aRequestWithoutATokenIs401WithABearerChallenge() {
        MvcTestResult result = SecurityReport.print("no token", mvc.get().uri("/orders/mine").exchange());

        assertThat(result).hasStatus(HttpStatus.UNAUTHORIZED);
        // Spring Security 7 adds where to find this API's RFC 9728 metadata to the challenge.
        assertThat(result.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE))
                .startsWith("Bearer")
                .doesNotContain("error=");
    }

    @Test
    void anExpiredTokenIs401() {
        String token = keycloak.token(ANANYA).expiredAgo(Duration.ofMinutes(2)).sign();

        assertRefused("expired 2 minutes ago", token, "Jwt expired at");
    }

    @Test
    void aTokenForAnotherAudienceIs401() {
        String token = keycloak.token(ANANYA).audience("payment-service").sign();

        assertRefused("aud payment-service", token, "The aud claim is not valid");
    }

    @Test
    void aTokenFromAnotherIssuerIs401() {
        String token = keycloak.token(ANANYA).issuer("https://login.example.com/realms/rasoi-rush").sign();

        assertRefused("iss https://login.example.com/...", token, "The iss claim is not valid");
    }

    @Test
    void aTokenSignedWithAnUnpublishedKeyIs401() {
        String token = keycloak.token(ANANYA).signedWithUnpublishedKey().sign();

        assertRefused("signed with a key the JWK Set lacks", token, "no matching key(s) found");
    }

    @Test
    void aTokenWhosePayloadWasEditedIs401() {
        // Rohan edits his own token so that "sub" says Ananya: the signature no longer fits.
        String token = keycloak.token(ROHAN).signThenEdit(ROHAN, ANANYA);

        assertRefused("rohan's token, sub edited to ananya's", token, "Invalid signature");
    }

    @Test
    void anUnsignedTokenIs401() {
        String token = keycloak.token(ANANYA).unsigned();

        assertRefused("alg none (no signature)", token, "Unsupported algorithm of none");
    }

    private void assertRefused(String what, String token, String reason) {
        MvcTestResult result = SecurityReport.print(what,
                mvc.get().uri("/orders/mine").header(HttpHeaders.AUTHORIZATION, "Bearer " + token).exchange());

        assertThat(result).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(result.getResponse().getHeader(HttpHeaders.WWW_AUTHENTICATE))
                .contains("error=\"invalid_token\"")
                .contains(reason);
    }
}
