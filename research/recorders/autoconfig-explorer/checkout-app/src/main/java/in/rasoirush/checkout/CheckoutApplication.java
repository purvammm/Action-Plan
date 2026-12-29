package in.rasoirush.checkout;

import in.rasoirush.paysetu.PaySetuClient;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.ConfigurableApplicationContext;

/**
 * checkout-app from lesson 3.2. It starts, prints what the PaySetu starter and Boot gave it, prints
 * the relevant entries of the condition evaluation report as one JSON line, and stops.
 */
@SpringBootApplication
public class CheckoutApplication {

    public static void main(String[] args) {
        ConfigurableApplicationContext context = SpringApplication.run(CheckoutApplication.class, args);
        String client = context.getBeanProvider(PaySetuClient.class).stream()
                .map(PaySetuClient::describe).findFirst().orElse("none");
        ReportPrinter.print(context, client);
        context.close();
    }
}
