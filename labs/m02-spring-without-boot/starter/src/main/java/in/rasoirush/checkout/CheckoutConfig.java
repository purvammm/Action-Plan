package in.rasoirush.checkout;

import org.springframework.context.annotation.Configuration;

/**
 * The whole Java configuration. Without Boot nothing is switched on for you: scanning,
 * proxies for @Aspect classes and the properties file are each one annotation here.
 */
@Configuration
// STEP 2: find the beans in this package and below (@ComponentScan), turn on proxies for @Aspect
// classes (@EnableAspectJAutoProxy) and read checkout.properties (@PropertySource)
public class CheckoutConfig {
}
