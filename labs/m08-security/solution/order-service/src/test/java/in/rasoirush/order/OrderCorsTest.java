package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/**
 * The browser asks before it sends a cross-origin request with an Authorization header: an OPTIONS
 * preflight without any token. Spring Security must answer it before authentication.
 */
@OrderServiceTest
class OrderCorsTest {

    @Autowired
    MockMvcTester mvc;

    @Test
    void aPreflightFromTheWebShopIsAllowed() {
        MvcTestResult result = preflight("http://localhost:5173");

        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN)).isEqualTo("http://localhost:5173");
        assertThat(result.getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS)).containsIgnoringCase("authorization");
        assertThat(result.getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_MAX_AGE)).isEqualTo("1800");
    }

    @Test
    void aPreflightFromAnotherOriginIsRefused() {
        MvcTestResult result = preflight("https://evil.example");

        assertThat(result).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(result.getResponse().getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN)).isNull();
    }

    private MvcTestResult preflight(String origin) {
        return SecurityReport.print("preflight from " + origin,
                mvc.options().uri("/orders/mine")
                        .header(HttpHeaders.ORIGIN, origin)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "authorization")
                        .exchange());
    }
}
