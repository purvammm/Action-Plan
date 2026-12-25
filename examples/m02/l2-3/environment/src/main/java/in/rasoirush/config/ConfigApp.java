package in.rasoirush.config;

import static java.util.stream.Collectors.joining;

import java.math.BigDecimal;
import java.util.Arrays;

import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.PropertySource;
import org.springframework.core.env.ConfigurableEnvironment;

@Configuration
@ComponentScan
@PropertySource("classpath:rasoi.properties")   // added after the system properties and environment variables
public class ConfigApp {

    public static void main(String[] args) {
        try (var ctx = new AnnotationConfigApplicationContext(ConfigApp.class)) {
            ConfigurableEnvironment env = ctx.getEnvironment();
            System.out.println("active profiles " + Arrays.toString(env.getActiveProfiles())
                    + ", default profiles " + Arrays.toString(env.getDefaultProfiles()));
            System.out.println("property sources: " + env.getPropertySources().stream()
                    .map(org.springframework.core.env.PropertySource::getName).collect(joining(" > ")));
            String key = "rasoi.delivery.fee";
            String winner = env.getPropertySources().stream().filter(source -> source.containsProperty(key))
                    .map(org.springframework.core.env.PropertySource::getName).findFirst().orElse("nowhere");
            System.out.println(key + " = " + env.getProperty(key) + " (first found in " + winner + ")");
            DeliveryPricing pricing = ctx.getBean(DeliveryPricing.class);
            System.out.println("delivery fee for a ₹30.00 basket: ₹" + pricing.feeFor(new BigDecimal("30.00")) + "; " + pricing);
            System.out.println("PaySetu client: " + ctx.getBean(PaySetuClient.class).describe());
            System.out.println("DroneDispatch registered: " + (ctx.getBeanNamesForType(DroneDispatch.class).length == 1));
        }
    }
}
