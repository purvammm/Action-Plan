package in.rasoirush.checkout;

import java.util.Map;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.env.MapPropertySource;

/** Starts the real context by hand, as CheckoutApp does, with the profiles and properties a test needs. */
final class Contexts {

    private Contexts() {}

    static AnnotationConfigApplicationContext start(String... profiles) {
        return start(Map.of(), profiles);
    }

    static AnnotationConfigApplicationContext start(Map<String, Object> properties, String... profiles) {
        AnnotationConfigApplicationContext context = new AnnotationConfigApplicationContext();
        context.getEnvironment().setActiveProfiles(profiles);
        // the first property source wins, so these beat checkout.properties
        context.getEnvironment().getPropertySources().addFirst(new MapPropertySource("test", properties));
        context.register(CheckoutConfig.class);
        context.refresh();
        return context;
    }
}
