package in.rasoirush.outbox;

import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Each service imports this: the outbox, its relay, the inbox and the consumers' error handling. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
@ComponentScan(basePackageClasses = OutboxConfiguration.class)
public class OutboxConfiguration {
}
