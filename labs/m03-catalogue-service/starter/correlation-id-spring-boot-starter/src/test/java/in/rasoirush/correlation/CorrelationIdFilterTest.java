package in.rasoirush.correlation;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.concurrent.atomic.AtomicReference;

import org.junit.jupiter.api.Test;
import org.slf4j.MDC;

import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

/** The filter on its own: no Spring context, no server. */
class CorrelationIdFilterTest {

    private static final String UUID_SHAPE = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

    private final CorrelationIdFilter filter = new CorrelationIdFilter("X-Correlation-Id");

    @Test
    void keepsASafeIdFromTheGateway() throws Exception {
        Run run = send("c-7f3a9c21-baner");

        assertThat(run.idSeenByTheController).isEqualTo("c-7f3a9c21-baner");
        assertThat(run.response.getHeader("X-Correlation-Id")).isEqualTo("c-7f3a9c21-baner");
    }

    @Test
    void generatesAUuidWhenTheCallerSendsNone() throws Exception {
        Run run = send(null);

        assertThat(run.idSeenByTheController).matches(UUID_SHAPE);
        assertThat(run.response.getHeader("X-Correlation-Id")).isEqualTo(run.idSeenByTheController);
    }

    @Test
    void replacesAnIdThatIsUnsafeToLog() throws Exception {
        // A line break would let a caller forge a second log line; 5 characters is too short to be unique.
        for (String unsafe : new String[] { "c-7f3a\n{\"message\":\"forged\"}", "c-7f3", "x".repeat(65), "c 7f3a9c21" }) {
            Run run = send(unsafe);
            assertThat(run.idSeenByTheController).as("replacement for %s", unsafe).matches(UUID_SHAPE);
            assertThat(run.response.getHeader("X-Correlation-Id")).isEqualTo(run.idSeenByTheController);
        }
    }

    @Test
    void removesTheIdWhenTheRequestEnds() throws Exception {
        send("c-7f3a9c21-baner");

        assertThat(MDC.get(CorrelationIdFilter.MDC_KEY)).as("MDC after the request").isNull();
    }

    @Test
    void readsTheHeaderItWasGiven() throws Exception {
        CorrelationIdFilter custom = new CorrelationIdFilter("X-Request-Id");
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/products/RR-SKU-0042");
        request.addHeader("X-Request-Id", "req-0000-1111");
        MockHttpServletResponse response = new MockHttpServletResponse();

        custom.doFilter(request, response, new MockFilterChain());

        assertThat(response.getHeader("X-Request-Id")).isEqualTo("req-0000-1111");
    }

    private Run send(String incomingId) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/products/RR-SKU-0042");
        if (incomingId != null) {
            request.addHeader("X-Correlation-Id", incomingId);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        AtomicReference<String> seen = new AtomicReference<>();
        // The "controller": whatever runs inside the chain sees the ID in the MDC.
        this.filter.doFilter(request, response, new MockFilterChain(new jakarta.servlet.http.HttpServlet() {
            @Override
            protected void service(jakarta.servlet.http.HttpServletRequest req, jakarta.servlet.http.HttpServletResponse res) {
                seen.set(MDC.get(CorrelationIdFilter.MDC_KEY));
            }
        }));
        return new Run(seen.get(), response);
    }

    private record Run(String idSeenByTheController, MockHttpServletResponse response) {
    }
}
