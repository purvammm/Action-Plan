package in.rasoirush.payment;

import java.util.function.Supplier;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;

@Configuration
@ComponentScan
public class NullSafetyApp {

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext(NullSafetyApp.class)) {
            CheckoutService checkout = ctx.getBean(CheckoutService.class);
            PaySetuSettings settings = ctx.getBean(PaySetuSettings.class);
            call("pointsOrNone", () -> checkout.pointsOrNone("RR-PNQ-2027-000123"));
            call("points", () -> checkout.points("RR-PNQ-2027-000123"));
            call("requiredWebhookUrl", settings::requiredWebhookUrl);
            call("webhookUrl", settings::webhookUrl);
        }
    }

    static void call(String name, Supplier<String> call) {
        try {
            System.out.println(name + "() -> " + call.get());
        } catch (RuntimeException e) {
            System.out.println(name + "() -> " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
}
