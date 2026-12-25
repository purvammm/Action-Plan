package in.rasoirush.checkout;

import in.rasoirush.paysetu.PaySetuClient;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Profile;

@SpringBootApplication
public class CheckoutApplication {

    public static void main(String[] args) {
        SpringApplication.run(CheckoutApplication.class, args).close();
    }

    @Bean
    ApplicationRunner report(ObjectProvider<PaySetuClient> client) {
        return args -> System.out.println(">> PaySetuClient: "
                + client.stream().map(PaySetuClient::describe).findFirst().orElse("none"));
    }

    // Local development: never call the PaySetu sandbox.
    @Bean
    @Profile("dev")
    PaySetuClient fakePaySetuClient() {
        return new PaySetuClient() {
            @Override
            public String collect(String orderId, long amountPaise, String vpa) {
                return "FAKE-" + orderId;
            }

            @Override
            public String describe() {
                return "fake client from the dev profile";
            }
        };
    }
}
