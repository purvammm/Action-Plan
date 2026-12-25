package in.rasoirush.config;

import org.springframework.context.annotation.Condition;
import org.springframework.context.annotation.ConditionContext;
import org.springframework.context.annotation.Conditional;
import org.springframework.core.type.AnnotatedTypeMetadata;
import org.springframework.stereotype.Component;

// Registered only when rasoi.drone.enabled=true: the Baner drone pilot.
@Component
@Conditional(DroneDispatch.DronePilotEnabled.class)
public class DroneDispatch {

    static class DronePilotEnabled implements Condition {
        @Override
        public boolean matches(ConditionContext context, AnnotatedTypeMetadata metadata) {
            // Runs while the configuration is parsed, before any bean exists.
            return context.getEnvironment().getProperty("rasoi.drone.enabled", Boolean.class, false);
        }
    }
}
