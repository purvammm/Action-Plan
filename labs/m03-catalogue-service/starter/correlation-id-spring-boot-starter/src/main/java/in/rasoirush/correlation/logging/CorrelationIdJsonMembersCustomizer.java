package in.rasoirush.correlation.logging;

import ch.qos.logback.classic.spi.ILoggingEvent;
import in.rasoirush.correlation.CorrelationIdFilter;

import org.springframework.boot.json.JsonWriter;
import org.springframework.boot.logging.structured.StructuredLoggingJsonMembersCustomizer;
import org.springframework.core.env.Environment;

/**
 * Makes "every log line has correlationId" literally true for Boot's structured JSON logs (ECS,
 * Logstash, GELF) with Logback. A line written inside a request already carries the MDC entry
 * that {@link CorrelationIdFilter} set; every other line (start-up, shutdown, connection-pool and
 * other background threads) gets the documented value of rasoi.correlation-id.outside-request,
 * "none" by default, so a search for correlationId:none finds exactly the lines outside a request.
 * <p>
 * Boot creates customizers before the application context exists, so this one is listed in
 * META-INF/spring.factories rather than declared as a bean, and it reads its setting from the
 * Environment that Boot passes to the constructor.
 */
public class CorrelationIdJsonMembersCustomizer implements StructuredLoggingJsonMembersCustomizer<ILoggingEvent> {

    private final String outsideRequest;

    public CorrelationIdJsonMembersCustomizer(Environment environment) {
        this.outsideRequest = environment.getProperty("rasoi.correlation-id.outside-request", "none");
    }

    @Override
    public void customize(JsonWriter.Members<ILoggingEvent> members) {
        // STEP 4: add the member CorrelationIdFilter.MDC_KEY with the value this.outsideRequest, but
        // only for events whose MDC has no such entry (event.getMDCPropertyMap()): a second
        // "correlationId" member would make the JSON ambiguous.
        // members.add(name, (event) -> ...) takes an extractor; .whenNotNull() on the result leaves
        // the member out whenever the extractor returns null.
    }
}
