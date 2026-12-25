package in.rasoirush.config;

import java.util.Arrays;
import java.util.List;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

@SpringBootApplication
@ConfigurationPropertiesScan          // registers DeliveryProperties as a bean
public class ConfigPropsApp {

    public static void main(String[] args) {
        SpringApplication.run(ConfigPropsApp.class, args);
    }

    @Bean
    ApplicationRunner report(DeliveryProperties delivery, PaySetuClient paySetu, Environment env,
                             @Value("${rasoi.delivery.stores}") List<String> storesViaValue) {
        return args -> {
            System.out.println("active profiles " + Arrays.toString(env.getActiveProfiles()) + ", PaySetu client " + paySetu.describe());
            System.out.println("fee=" + delivery.fee() + " freeAbove=" + delivery.freeAbove() + " promise=" + delivery.promise()
                    + " stores=" + delivery.stores().size());
            System.out.println("paysetu " + delivery.paysetu());
            System.out.println("the same stores through @Value List<String>: " + storesViaValue.size() + " entries");
        };
    }
}
