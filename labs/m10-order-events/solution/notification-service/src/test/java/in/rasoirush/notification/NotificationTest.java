package in.rasoirush.notification;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * The whole notification-service: its listener on the real order-events topic, its error handler and
 * PostgreSQL. ScriptedSmsGateway replaces the SMS provider. One configuration, so one context.
 */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = {
        "spring.main.banner-mode=off", "logging.level.root=WARN",
        // the error handler logs every failed attempt; the tests below fail on purpose
        "logging.level.org.springframework.kafka.listener=ERROR",
        "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR" })
@Import({ TestcontainersConfiguration.class, ScriptedSmsGateway.class, Topics.class })
@interface NotificationTest {
}
