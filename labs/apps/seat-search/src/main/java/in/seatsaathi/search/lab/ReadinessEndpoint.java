package in.seatsaathi.search.lab;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.actuate.endpoint.annotation.Endpoint;
import org.springframework.boot.actuate.endpoint.annotation.ReadOperation;
import org.springframework.boot.actuate.endpoint.annotation.WriteOperation;
import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Lab switch on the management port (8081): flip this instance's readiness without stopping it.
 *
 * <pre>
 * curl -s localhost:8081/actuator/readiness
 * curl -s -X POST localhost:8081/actuator/readiness -H 'Content-Type: application/json' \
 *      -d '{"state":"REFUSING_TRAFFIC"}'      # readiness probe now fails with 503
 * curl -s -X POST localhost:8081/actuator/readiness -H 'Content-Type: application/json' \
 *      -d '{"state":"ACCEPTING_TRAFFIC"}'     # back in rotation
 * </pre>
 *
 * Lab-only: anyone who can reach port 8081 can use it. Keep 8081 off Services and Gateways, and
 * remove {@code readiness} from {@code management.endpoints.web.exposure.include} outside the labs.
 */
@Component
@Endpoint(id = "readiness")
public class ReadinessEndpoint {

    private static final Logger log = LoggerFactory.getLogger(ReadinessEndpoint.class);

    private final ApplicationAvailability availability;
    private final ApplicationEventPublisher publisher;

    ReadinessEndpoint(ApplicationAvailability availability, ApplicationEventPublisher publisher) {
        this.availability = availability;
        this.publisher = publisher;
    }

    @ReadOperation
    public Map<String, String> states() {
        return Map.of("readinessState", availability.getReadinessState().name(),
                "livenessState", availability.getLivenessState().name());
    }

    @WriteOperation
    public Map<String, String> change(ReadinessState state) {
        AvailabilityChangeEvent.publish(publisher, this, state);
        log.warn("Lab switch: readiness set to {} through /actuator/readiness", state);
        return states();
    }
}
