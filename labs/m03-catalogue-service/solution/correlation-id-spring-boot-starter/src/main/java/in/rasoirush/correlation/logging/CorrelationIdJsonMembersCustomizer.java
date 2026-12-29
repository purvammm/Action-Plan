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
        // Only when the MDC has no entry: a second "correlationId" member would make the JSON ambiguous.
        members.add(CorrelationIdFilter.MDC_KEY,
                (event) -> event.getMDCPropertyMap().containsKey(CorrelationIdFilter.MDC_KEY) ? null : this.outsideRequest)
                .whenNotNull();
    }
}
