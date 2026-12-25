package in.rasoirush.fixtures;

import in.rasoirush.checkout.timing.MethodTimings;
import in.rasoirush.checkout.timing.TimingAspect;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.EnableAspectJAutoProxy;
import org.springframework.context.annotation.Import;

/**
 * A small context with the real aspect and one fixture bean. It lives outside in.rasoirush.checkout
 * so that the component scan of CheckoutConfig never picks it up.
 */
@Configuration
@EnableAspectJAutoProxy
@Import({TimingAspect.class, MethodTimings.class})
public class ShelfAuditConfig {

    @Bean
    ShelfAudit shelfAudit() {
        return new ShelfAudit();
    }
}
