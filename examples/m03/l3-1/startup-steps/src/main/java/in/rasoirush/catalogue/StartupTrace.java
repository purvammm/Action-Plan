package in.rasoirush.catalogue;

import org.springframework.boot.availability.AvailabilityChangeEvent;
import org.springframework.boot.context.event.ApplicationContextInitializedEvent;
import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.boot.context.event.ApplicationPreparedEvent;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.boot.context.event.ApplicationStartedEvent;
import org.springframework.boot.context.event.ApplicationStartingEvent;
import org.springframework.boot.web.server.context.WebServerInitializedEvent;
import org.springframework.context.ApplicationEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.ContextRefreshedEvent;

/** Prints each start-up and shutdown event in the order SpringApplication publishes it. */
class StartupTrace implements ApplicationListener<ApplicationEvent> {

    private int step;

    @Override
    public void onApplicationEvent(ApplicationEvent event) {
        String detail = switch (event) {
            case ApplicationStartingEvent e -> "listeners and initializers loaded from spring.factories";
            case ApplicationEnvironmentPreparedEvent e ->
                "environment ready: rasoirush.store=" + e.getEnvironment().getProperty("rasoirush.store");
            case ApplicationContextInitializedEvent e ->
                "context created: " + e.getApplicationContext().getClass().getSimpleName();
            case ApplicationPreparedEvent e ->
                "bean definitions loaded: " + e.getApplicationContext().getBeanDefinitionCount();
            case WebServerInitializedEvent e -> "Tomcat listening (inside refresh)";
            case ContextRefreshedEvent e ->
                "refresh done: " + e.getApplicationContext().getBeanDefinitionCount() + " bean definitions";
            case ApplicationStartedEvent e -> "started: runners not called yet";
            case AvailabilityChangeEvent<?> e -> "availability is now " + e.getState();
            case ApplicationReadyEvent e -> "ready";
            case ContextClosedEvent e -> "close() called";
            default -> null;
        };
        if (detail != null) {
            System.out.printf(">> %2d %-35s %s%n", ++step, event.getClass().getSimpleName(), detail);
        }
    }
}
