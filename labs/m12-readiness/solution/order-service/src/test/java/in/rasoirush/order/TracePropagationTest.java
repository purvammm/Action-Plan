package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.boot.micrometer.tracing.test.autoconfigure.AutoConfigureTracing;
import org.springframework.test.context.TestPropertySource;

/** Traces: the call to catalogue-service continues the trace of the checkout that caused it. */
@AutoConfigureTracing
@TestPropertySource(properties = "management.tracing.export.otlp.enabled=false")   // propagate, export nothing
class TracePropagationTest extends OrderServiceTest {

    @Test
    void theCatalogueCallCarriesTheTraceOfTheCheckout() {
        String traceId = "0af7651916cd43dd8448eb211c80319c";
        assertThat(post(ANANYA, UUID.randomUUID().toString()).header("traceparent", "00-" + traceId + "-b7ad6b7169203331-01"))
                .hasStatus(201);
        System.out.printf(">> traceparent at catalogue-service: %s%n", downstream.catalogueTraceparents);
        assertThat(downstream.catalogueTraceparents).as("traceparent headers that reached catalogue-service")
                .anySatisfy(traceparent -> assertThat(traceparent).contains(traceId));
    }
}
