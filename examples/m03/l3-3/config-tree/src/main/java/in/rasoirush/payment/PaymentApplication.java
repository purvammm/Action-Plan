package in.rasoirush.payment;

import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.boot.context.properties.source.ConfigurationPropertyName;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@SpringBootApplication
@ConfigurationPropertiesScan
public class PaymentApplication {

    public static void main(String[] args) {
        SpringApplication.run(PaymentApplication.class, args).close();
    }

    @Bean
    ApplicationRunner show(PaySetuProperties paySetu, Environment env) {
        ConfigurationPropertyName secret = ConfigurationPropertyName.of("rasoi.paysetu.webhook-secret");
        return args -> {
            System.out.println(">> " + paySetu);
            for (var source : ConfigurationPropertySources.get(env)) {
                var property = source.getConfigurationProperty(secret);
                if (property != null) {
                    String origin = String.valueOf(property.getOrigin())
                            .replace(System.getProperty("user.dir") + "/", "");   // shorten the absolute path
                    System.out.println(">> webhook-secret: " + paySetu.webhookSecret().length()
                            + " characters from " + origin);
                    return;
                }
            }
        };
    }
}
