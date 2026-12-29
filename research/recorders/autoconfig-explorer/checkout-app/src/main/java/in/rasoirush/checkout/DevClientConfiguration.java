package in.rasoirush.checkout;

import in.rasoirush.paysetu.PaySetuClient;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** User bean toggle "fakePaySetuClient": local development never calls the PaySetu sandbox. */
@Configuration(proxyBeanMethods = false)
@Profile("dev")
class DevClientConfiguration {

    @Bean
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
