package in.rasoirush.correlation.logging;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.LoggerContext;
import ch.qos.logback.classic.spi.LoggingEvent;
import org.junit.jupiter.api.Test;

import org.springframework.boot.logging.logback.StructuredLogEncoder;
import org.springframework.core.env.Environment;
import org.springframework.mock.env.MockEnvironment;

/**
 * Runs Boot's real ECS encoder, which loads JSON members customizers from META-INF/spring.factories,
 * exactly as it does when catalogue-service starts with logging.structured.format.console=ecs.
 */
class CorrelationIdJsonMembersCustomizerTest {

    @Test
    void aLineOutsideARequestGetsTheDocumentedValue() {
        String json = encode(new MockEnvironment(), Map.of());

        assertThat(json).contains("\"message\":\"Started CatalogueApplication\"").contains("\"correlationId\":\"none\"");
    }

    @Test
    void aLineInsideARequestKeepsItsOwnIdOnce() {
        String json = encode(new MockEnvironment(), Map.of("correlationId", "c-7f3a9c21-baner"));

        assertThat(json).contains("\"correlationId\":\"c-7f3a9c21-baner\"").doesNotContain("\"none\"");
        assertThat(json.split("\"correlationId\"", -1)).as("correlationId members").hasSize(2);
    }

    @Test
    void theValueOutsideARequestIsASetting() {
        MockEnvironment environment = new MockEnvironment().withProperty("rasoi.correlation-id.outside-request", "system");

        assertThat(encode(environment, Map.of())).contains("\"correlationId\":\"system\"");
    }

    @Test
    void worksForTheOtherJsonFormatsToo() {
        assertThat(encode(new MockEnvironment(), Map.of(), "logstash")).contains("\"correlationId\":\"none\"");
    }

    private static String encode(Environment environment, Map<String, String> mdc) {
        return encode(environment, mdc, "ecs");
    }

    private static String encode(Environment environment, Map<String, String> mdc, String format) {
        LoggerContext context = new LoggerContext();
        context.putObject(Environment.class.getName(), environment);
        StructuredLogEncoder encoder = new StructuredLogEncoder();
        encoder.setContext(context);
        encoder.setFormat(format);
        encoder.start();
        LoggingEvent event = new LoggingEvent(CorrelationIdJsonMembersCustomizerTest.class.getName(),
                context.getLogger("in.rasoirush.catalogue.CatalogueApplication"), Level.INFO,
                "Started CatalogueApplication", null, null);
        event.setMDCPropertyMap(mdc);
        return new String(encoder.encode(event), StandardCharsets.UTF_8);
    }
}
