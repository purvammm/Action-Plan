package in.rasoirush.order;

import static in.rasoirush.order.Callers.anonymous;
import static in.rasoirush.order.Callers.as;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.stream.Stream;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

// One row per rule: request, caller, expected status. Subclasses choose the security configuration.
abstract class RuleProbes {

    @Autowired
    MockMvcTester mvc;

    @MockitoBean
    JwtDecoder jwtDecoder;   // the jwt() post-processor bypasses decoding; the chain still needs the bean

    static final String ORDER = "/orders/RR-PNQ-2027-000123";   // Ananya's order

    static Stream<Arguments> orderedCases() {
        return Stream.of(
            Arguments.of("GET", "/products/RR-SKU-0042", anonymous(), 200),
            Arguments.of("GET", ORDER, anonymous(), 401),
            Arguments.of("GET", ORDER, as("ananya", "ROLE_CUSTOMER"), 200),
            Arguments.of("GET", ORDER, as("rohan", "ROLE_CUSTOMER"), 403),
            Arguments.of("GET", ORDER, as("kavya", "ROLE_STAFF"), 200),
            Arguments.of("POST", ORDER + "/refund", as("ananya", "ROLE_CUSTOMER"), 403),
            Arguments.of("POST", ORDER + "/refund", as("kavya", "ROLE_STAFF"), 200),
            Arguments.of("POST", ORDER + "/refund", as("kavya", "STAFF"), 403),
            Arguments.of("PATCH", ORDER + "/address", as("rohan", "ROLE_CUSTOMER"), 403),
            Arguments.of("PATCH", ORDER + "/address", as("ananya", "ROLE_CUSTOMER"), 204),
            Arguments.of("PUT", "/products/RR-SKU-0042", as("catalogue-admin", "SCOPE_catalogue:read"), 403),
            Arguments.of("PUT", "/products/RR-SKU-0042", as("catalogue-admin", "SCOPE_catalogue:write"), 200));
    }

    static Stream<Arguments> shadowedCases() {
        return Stream.of(
            Arguments.of("POST", ORDER + "/refund", as("ananya", "ROLE_CUSTOMER"), 200),
            Arguments.of("GET", ORDER, as("rohan", "ROLE_CUSTOMER"), 200));
    }

    void probe(String method, String uri, Callers caller, int expected) {
        var result = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .request(HttpMethod.valueOf(method), uri)
                .contentType(MediaType.APPLICATION_JSON).content("{}")
                .with(caller.token()));
        int status = result.getResponse().getStatus();
        System.out.printf("%-6s %-38s %-40s -> %d%n", method, uri, caller, status);
        assertThat(status).isEqualTo(expected);
    }

    abstract static class Ordered extends RuleProbes {
        @ParameterizedTest(name = "{0} {1} as {2}")
        @MethodSource("in.rasoirush.order.RuleProbes#orderedCases")
        void rule(String method, String uri, Callers caller, int expected) {
            probe(method, uri, caller, expected);
        }
    }

    abstract static class Shadowed extends RuleProbes {
        @ParameterizedTest(name = "{0} {1} as {2}")
        @MethodSource("in.rasoirush.order.RuleProbes#shadowedCases")
        void rule(String method, String uri, Callers caller, int expected) {
            probe(method, uri, caller, expected);
        }
    }
}
