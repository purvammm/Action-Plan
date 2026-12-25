package in.rasoirush.checkout;

import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.context.annotation.PropertySource;

/**
 * The whole Java configuration. Without Boot nothing is switched on for you: scanning,
 * proxies for @Aspect classes and the properties file are each one annotation here.
 */
@Configuration
// STEP 2: find the beans in this package and below, turn on @Aspect proxies, read checkout.properties
@ComponentScan
@EnableAspectJAutoProxy   // proxyTargetClass = false: JDK proxies for beans with interfaces, CGLIB otherwise
@PropertySource("classpath:checkout.properties")
public class CheckoutConfig {
}
