package in.rasoirush.order;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

/**
 * The customers of the demo data, by their Keycloak user IDs ("sub"), and a signed-in request for
 * each. spring-security-test's jwt() puts a JwtAuthenticationToken in the security context without
 * any signature check, so the tests need no Keycloak (lesson 8.3).
 */
final class Customers {

    static final String ANANYA = "8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042";
    static final String ROHAN = "5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456";
    static final String MEERA = "c7a4e9d1-2b3f-4e6a-9d8c-1f5e3a7b0789";

    private Customers() {
    }

    /** A request from this customer, with the orders:read scope the web shop's tokens carry. */
    static RequestPostProcessor signedIn(String subject) {
        return jwt().jwt(token -> token.subject(subject)).authorities(new SimpleGrantedAuthority("SCOPE_orders:read"));
    }
}
