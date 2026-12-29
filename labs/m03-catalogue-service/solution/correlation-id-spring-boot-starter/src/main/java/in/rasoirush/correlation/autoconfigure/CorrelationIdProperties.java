package in.rasoirush.correlation.autoconfigure;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Settings under rasoi.correlation-id.*.
 *
 * @param enabled whether the starter registers its filter at all
 * @param header the request and response header that carries the ID, as the gateway sends it
 * @param outsideRequest the correlationId written on log lines outside a request: start-up,
 *        shutdown and background threads (read by CorrelationIdJsonMembersCustomizer)
 */
@ConfigurationProperties("rasoi.correlation-id")
public record CorrelationIdProperties(
        @DefaultValue("true") boolean enabled,
        @DefaultValue("X-Correlation-Id") String header,
        @DefaultValue("none") String outsideRequest) {
}
